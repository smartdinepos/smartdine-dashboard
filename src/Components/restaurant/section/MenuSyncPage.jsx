import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Tag,
  Progress,
  Alert,
  Empty,
  Spin,
  Row,
  Col,
  Tooltip,
  Modal,
  Checkbox,
  message
} from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  usePipelineJobs,
  useMenuSyncJobs,
  useRestaurantLayout,
  useRunMenuSync,
  isJobActive
} from '../../../hooks/useMenuPipeline';

const { Title, Text } = Typography;

const STATUS_META = {
  queued: { color: 'default', icon: <ClockCircleOutlined />, label: 'Queued' },
  waiting: { color: 'default', icon: <ClockCircleOutlined />, label: 'Waiting' },
  active: { color: 'processing', icon: <SyncOutlined spin />, label: 'Active' },
  processing: { color: 'processing', icon: <SyncOutlined spin />, label: 'Processing' },
  completed: { color: 'success', icon: <CheckCircleOutlined />, label: 'Completed' },
  failed: { color: 'error', icon: <CloseCircleOutlined />, label: 'Failed' }
};

function formatTime (val) {
  if (!val) return '-';
  const d = dayjs(val);
  return d.isValid() ? d.format('MMM D, YYYY HH:mm:ss') : String(val);
}

function getStatusMeta (status) {
  const key = String(status || '').toLowerCase();
  return STATUS_META[key] || { color: 'default', icon: null, label: status || 'Unknown' };
}

const PIPELINE_STAGES = ['enrichment', 'categorization', 'guest-capacity'];

const STAGE_LABELS = {
  enrichment: 'Enrichment',
  categorization: 'Categorization',
  'guest-capacity': 'Guest Capacity'
};

function getJobGroupId (job) {
  return (
    job?.flowId ||
    job?.flow_id ||
    job?.params?.flowId ||
    job?.params?.flow_id ||
    job?.syncJobId ||
    job?.batchId ||
    job?.runId ||
    job?.correlationId ||
    job?.params?.syncJobId ||
    job?.params?.batchId ||
    null
  );
}

function getJobTimestampMs (job) {
  const raw = job?.startedAt || job?.createdAt || job?.completedAt;
  if (!raw) return 0;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? t : 0;
}

function getRunOverallStatus (stagesMap) {
  const jobs = Object.values(stagesMap).filter(Boolean);
  if (jobs.length === 0) return 'queued';
  if (jobs.some((j) => String(j.status || '').toLowerCase() === 'failed')) return 'failed';
  if (jobs.some(isJobActive)) return 'processing';
  if (PIPELINE_STAGES.every((s) => String(stagesMap[s]?.status || '').toLowerCase() === 'completed')) {
    return 'completed';
  }
  if (jobs.every((j) => String(j.status || '').toLowerCase() === 'completed')) {
    return 'completed';
  }
  return jobs[0]?.status || 'queued';
}

function groupPipelineRuns (pipelineJobs, syncJobs) {
  if (!Array.isArray(pipelineJobs) || pipelineJobs.length === 0) return [];

  const sorted = [...pipelineJobs].sort((a, b) => getJobTimestampMs(a) - getJobTimestampMs(b));
  const syncById = new Map();
  for (const s of syncJobs || []) {
    const sid = s?.id || s?._id;
    if (sid) syncById.set(String(sid), s);
  }

  const runs = [];
  const runsById = new Map();

  for (const job of sorted) {
    const stage = job?.params?.stage || job?.stage || 'unknown';
    const explicitId = getJobGroupId(job);

    if (explicitId) {
      const key = String(explicitId);
      let run = runsById.get(key);
      if (!run) {
        run = {
          key,
          groupId: key,
          syncJob: syncById.get(key) || null,
          stages: {},
          isSingleItem: Boolean(
            job?.params?.menuItemPosIds?.length || job?.params?.menuItemIds?.length
          ),
          startedAt: job?.startedAt || job?.createdAt,
          lastActivityMs: getJobTimestampMs(job),
          total: job?.progress?.total ?? null
        };
        runsById.set(key, run);
        runs.push(run);
      }
      run.stages[stage] = job;
      run.lastActivityMs = Math.max(
        run.lastActivityMs,
        job?.completedAt ? new Date(job.completedAt).getTime() : getJobTimestampMs(job)
      );
      continue;
    }

    // Fallback when no explicit linking ID is returned: chain by stage order, item scope & timestamp
    const jobMs = getJobTimestampMs(job);
    const jobTotal = job?.progress?.total ?? null;
    const isSingle = Boolean(
      job?.params?.menuItemPosIds?.length || job?.params?.menuItemIds?.length
    );

    let targetRun = null;
    for (let i = runs.length - 1; i >= 0; i--) {
      const candidate = runs[i];
      if (candidate.groupId) continue; // don't mix explicit-ID runs with heuristic runs
      if (candidate.stages[stage]) continue; // stage already occupied in this run
      if (candidate.isSingleItem !== isSingle) continue;
      if (
        candidate.total != null &&
        jobTotal != null &&
        Number(candidate.total) !== Number(jobTotal)
      ) {
        continue;
      }
      if (Math.abs(jobMs - candidate.lastActivityMs) <= 10 * 60 * 1000) {
        targetRun = candidate;
        break;
      }
    }

    if (!targetRun) {
      targetRun = {
        key: String(job?._id || job?.id || runs.length),
        groupId: null,
        syncJob: null,
        stages: {},
        isSingleItem: isSingle,
        startedAt: job?.startedAt || job?.createdAt,
        lastActivityMs: jobMs,
        total: jobTotal
      };
      runs.push(targetRun);
    }

    targetRun.stages[stage] = job;
    const endMs = job?.completedAt ? new Date(job.completedAt).getTime() : jobMs;
    if (Number.isFinite(endMs)) {
      targetRun.lastActivityMs = Math.max(targetRun.lastActivityMs, endMs);
    }
  }

  // Attach closest preceding sync job for heuristic runs if not already linked
  const sortedSyncs = [...(syncJobs || [])].sort(
    (a, b) => getJobTimestampMs(a) - getJobTimestampMs(b)
  );
  for (const run of runs) {
    if (run.syncJob || run.isSingleItem) continue;
    const runStartMs = run.startedAt ? new Date(run.startedAt).getTime() : 0;
    let bestSync = null;
    for (const s of sortedSyncs) {
      const sMs = getJobTimestampMs(s);
      if (Math.abs(runStartMs - sMs) <= 60 * 1000) {
        bestSync = s;
      }
    }
    if (bestSync) run.syncJob = bestSync;
  }

  return runs.reverse();
}

function renderStatusTag (status) {
  const meta = getStatusMeta(status);
  return (
    <Tag color={meta.color} icon={meta.icon} style={{ marginInlineEnd: 0 }}>
      {meta.label}
    </Tag>
  );
}

export default function MenuSyncPage () {
  const { rid } = useParams();
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [selectedAreaPosIds, setSelectedAreaPosIds] = useState([]);

  const {
    data: pipelineJobs = [],
    isLoading: pipelineLoading,
    isError: pipelineError,
    error: pipelineErrObj
  } = usePipelineJobs(rid);

  const {
    data: syncJobs = []
  } = useMenuSyncJobs(rid);

  const {
    data: layoutData,
    isLoading: layoutLoading,
    isError: layoutError,
    error: layoutErrObj
  } = useRestaurantLayout(rid);

  const runMenuSyncMutation = useRunMenuSync(rid);

  const areas = useMemo(() => layoutData?.areas || [], [layoutData]);
  const areaNameMap = useMemo(() => {
    const map = new Map();
    for (const a of areas) {
      if (a?.posId != null) {
        map.set(String(a.posId), a.name || `Area ${a.posId}`);
      }
    }
    return map;
  }, [areas]);

  const anyPipelineActive = pipelineJobs.some(isJobActive);
  const anySyncActive = syncJobs.some(isJobActive);
  const hasAreas = !layoutLoading && !layoutError && areas.length > 0;
  const syncDisabled = anySyncActive || !hasAreas;
  const syncDisabledReason = anySyncActive
    ? 'Menu sync is currently running'
    : layoutLoading
      ? 'Loading dining area details…'
      : !hasAreas
        ? 'Dining area details are unavailable'
        : '';

  const latestSyncJob = syncJobs[0] || null;
  const latestSyncAreaIds = latestSyncJob?.areaPosIds || latestSyncJob?.params?.areaPosIds || [];
  const pipelineRuns = useMemo(
    () => groupPipelineRuns(pipelineJobs, syncJobs),
    [pipelineJobs, syncJobs]
  );

  useEffect(() => {
    if (!syncModalOpen || areas.length === 0) return;
    const activeIds = areas
      .filter((a) => String(a?.status || '').toLowerCase() === 'active')
      .map((a) => String(a.posId))
      .filter(Boolean);
    const defaultIds = activeIds.length > 0
      ? activeIds
      : areas.map((a) => String(a.posId)).filter(Boolean);
    setSelectedAreaPosIds(defaultIds);
  }, [syncModalOpen, areas]);

  const handleConfirmMenuSync = async () => {
    if (selectedAreaPosIds.length === 0) {
      message.warning('Select at least one dining area to sync');
      return;
    }
    try {
      await runMenuSyncMutation.mutateAsync(selectedAreaPosIds);
      message.success('Menu sync job queued');
      setSyncModalOpen(false);
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to start menu sync';
      message.error(errMsg);
    }
  };

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            Menu Sync & AI Pipeline
          </Title>
          <Text type='secondary'>
            {anyPipelineActive
              ? 'Auto-refreshing every 4s while pipeline jobs are running…'
              : 'Monitor Petpooja POS sync and AI menu enrichment pipeline status.'}
          </Text>
        </div>

        <Space>
          <Tooltip title={syncDisabledReason}>
            <Button
              type='primary'
              icon={<SyncOutlined />}
              onClick={() => setSyncModalOpen(true)}
              loading={runMenuSyncMutation.isPending}
              disabled={syncDisabled}
            >
              Run Menu Sync
            </Button>
          </Tooltip>
        </Space>
      </div>

      {/* Dining Areas */}
      <Card size='small' style={{ marginBottom: 16 }}>
        <Space wrap align='center'>
          <Text strong>Dining Areas:</Text>
          {layoutLoading ? (
            <Spin size='small' />
          ) : layoutError || areas.length === 0 ? (
            <Text type='secondary'>Area details unavailable</Text>
          ) : (
            areas.map((area) => (
              <Tag
                key={area.posId}
                color={String(area.status || '').toLowerCase() === 'active' ? 'blue' : 'default'}
              >
                {area.name || `Area ${area.posId}`}
              </Tag>
            ))
          )}
        </Space>
      </Card>

      {/* Initial POS Sync Status */}
      {latestSyncJob && (
        <Card
          size='small'
          title='Initial Petpooja POS Sync'
          extra={renderStatusTag(latestSyncJob.status)}
          style={{ marginBottom: 16 }}
        >
          <Space size='large' wrap>
            {Array.isArray(latestSyncAreaIds) && latestSyncAreaIds.length > 0 && (
              <div>
                <Text type='secondary'>Areas: </Text>
                <Space wrap size={[4, 4]}>
                  {latestSyncAreaIds.map((id) => (
                    <Tag key={String(id)}>
                      {areaNameMap.get(String(id)) || String(id)}
                    </Tag>
                  ))}
                </Space>
              </div>
            )}
            <div>
              <Text type='secondary'>Started: </Text>
              <Text>{formatTime(latestSyncJob.startedAt || latestSyncJob.createdAt)}</Text>
            </div>
            <div>
              <Text type='secondary'>Completed: </Text>
              <Text>{formatTime(latestSyncJob.completedAt)}</Text>
            </div>
            {latestSyncJob.error && (
              <Text type='danger'>Error: {String(latestSyncJob.error)}</Text>
            )}
          </Space>
        </Card>
      )}

      {/* Error State */}
      {pipelineError && (
        <Alert
          type='error'
          showIcon
          style={{ marginBottom: 16 }}
          message='Failed to load pipeline jobs'
          description={pipelineErrObj?.response?.data?.message || pipelineErrObj?.message}
        />
      )}

      {/* Pipeline Jobs */}
      {pipelineLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size='large' />
        </div>
      ) : pipelineJobs.length === 0 ? (
        <Card>
          <Empty
            description='No pipeline jobs found yet. Click "Run Menu Sync" to sync from Petpooja POS.'
          />
        </Card>
      ) : (
        <Space direction='vertical' size={16} style={{ width: '100%' }}>
          {pipelineRuns.map((run, runIdx) => {
            const overallStatus = getRunOverallStatus(run.stages);
            const runNumber = pipelineRuns.length - runIdx;
            const syncAreas =
              run.syncJob?.areaPosIds || run.syncJob?.params?.areaPosIds || [];

            return (
              <Card
                key={run.key}
                title={
                  <Space wrap>
                    <Text strong>
                      {run.isSingleItem
                        ? `AI Item Run #${runNumber}`
                        : `Sync Pipeline Run #${runNumber}`}
                    </Text>
                    {run.groupId && (
                      <Text code style={{ fontSize: 11 }}>{run.groupId}</Text>
                    )}
                    {run.startedAt && (
                      <Text type='secondary' style={{ fontSize: 12, fontWeight: 400 }}>
                        {formatTime(run.startedAt)}
                      </Text>
                    )}
                    {Array.isArray(syncAreas) && syncAreas.length > 0 && (
                      <Space size={4} wrap>
                        {syncAreas.map((id) => (
                          <Tag key={String(id)} color='blue' style={{ marginInlineEnd: 0 }}>
                            {areaNameMap.get(String(id)) || String(id)}
                          </Tag>
                        ))}
                      </Space>
                    )}
                  </Space>
                }
                extra={renderStatusTag(overallStatus)}
              >
                <Row gutter={[16, 16]}>
                  {PIPELINE_STAGES.map((stageKey) => {
                    const job = run.stages[stageKey];
                    const status = String(job?.status || 'pending').toLowerCase();
                    const processed = Number(job?.progress?.processed ?? 0);
                    const total = Number(job?.progress?.total ?? 0);
                    const failedProgress = Number(job?.progress?.failed ?? 0);
                    const percent =
                      total > 0
                        ? Math.round((processed / total) * 100)
                        : status === 'completed'
                          ? 100
                          : 0;
                    const resultSucceeded = job?.result?.succeeded;
                    const resultFailed = job?.result?.failed;

                    return (
                      <Col xs={24} md={8} key={stageKey}>
                        <div
                          style={{
                            border: '1px solid #f0f0f0',
                            borderRadius: 8,
                            padding: 16,
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                            background: job ? '#fff' : '#fafafa'
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 12
                            }}
                          >
                            <Text strong>{STAGE_LABELS[stageKey] || stageKey}</Text>
                            {job ? renderStatusTag(job.status) : <Tag>Pending</Tag>}
                          </div>

                          <Progress
                            type='circle'
                            size={96}
                            percent={percent}
                            status={
                              status === 'failed'
                                ? 'exception'
                                : status === 'completed'
                                  ? 'success'
                                  : isJobActive(job)
                                    ? 'active'
                                    : 'normal'
                            }
                            format={() =>
                              job ? (
                                <span style={{ fontSize: 13 }}>
                                  <strong>{processed}</strong>/{total || '?'}
                                </span>
                              ) : (
                                <span style={{ fontSize: 12, color: '#8c8c8c' }}>—</span>
                              )
                            }
                          />

                          <div style={{ marginTop: 12, fontSize: 12, width: '100%' }}>
                            {job ? (
                              <Space direction='vertical' size={2} style={{ width: '100%' }}>
                                {failedProgress > 0 && (
                                  <Text type='danger'>Failed: {failedProgress}</Text>
                                )}
                                {(resultSucceeded !== undefined || resultFailed !== undefined) && (
                                  <div>
                                    {resultSucceeded !== undefined && (
                                      <Tag color='success'>{resultSucceeded} succeeded</Tag>
                                    )}
                                    {resultFailed !== undefined && Number(resultFailed) > 0 && (
                                      <Tag color='error'>{resultFailed} failed</Tag>
                                    )}
                                  </div>
                                )}
                                <Text type='secondary'>
                                  Started: {formatTime(job.startedAt || job.createdAt)}
                                </Text>
                                {job.completedAt && (
                                  <Text type='secondary'>
                                    Completed: {formatTime(job.completedAt)}
                                  </Text>
                                )}
                                {job.error && (
                                  <Alert
                                    type='error'
                                    showIcon
                                    style={{ marginTop: 8, textAlign: 'left' }}
                                    message={
                                      typeof job.error === 'string'
                                        ? job.error
                                        : JSON.stringify(job.error)
                                    }
                                  />
                                )}
                              </Space>
                            ) : (
                              <Text type='secondary'>Waiting for previous stage</Text>
                            )}
                          </div>
                        </div>
                      </Col>
                    );
                  })}
                </Row>
              </Card>
            );
          })}
        </Space>
      )}

      <Modal
        title='Confirm Menu Sync'
        open={syncModalOpen}
        onOk={handleConfirmMenuSync}
        onCancel={() => setSyncModalOpen(false)}
        okText='Run Menu Sync'
        confirmLoading={runMenuSyncMutation.isPending}
        okButtonProps={{ disabled: layoutLoading || selectedAreaPosIds.length === 0 }}
      >
        <p>
          This will pull and synchronize the latest menu catalog from Petpooja POS for the selected dining areas.
        </p>

        {layoutLoading ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : layoutError ? (
          <Alert
            type='error'
            showIcon
            message='Failed to fetch restaurant layout areas'
            description={layoutErrObj?.response?.data?.message || layoutErrObj?.message}
          />
        ) : areas.length === 0 ? (
          <Empty description='No dining areas found for this restaurant.' />
        ) : (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              Dining Areas ({selectedAreaPosIds.length} selected)
            </Text>
            <Checkbox.Group
              value={selectedAreaPosIds}
              onChange={(vals) => setSelectedAreaPosIds(vals.map(String))}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              {areas.map((area) => (
                <Checkbox key={area.posId} value={String(area.posId)}>
                  <Space>
                    <Text>{area.name || `Area ${area.posId}`}</Text>
                    <Text code style={{ fontSize: 11 }}>{area.posId}</Text>
                    {area.status && (
                      <Tag color={area.status === 'active' ? 'green' : 'default'}>
                        {area.status}
                      </Tag>
                    )}
                  </Space>
                </Checkbox>
              ))}
            </Checkbox.Group>
          </div>
        )}
      </Modal>
    </div>
  );
}
