import { useParams, useNavigate } from 'react-router-dom';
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
  message
} from 'antd';
import {
  ReloadOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  usePipelineJobs,
  useMenuSyncJobs,
  useRunMenuPipeline,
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
  const navigate = useNavigate();

  const {
    data: pipelineJobs = [],
    isLoading: pipelineLoading,
    isFetching: pipelineFetching,
    isError: pipelineError,
    error: pipelineErrObj,
    refetch: refetchPipeline
  } = usePipelineJobs(rid);

  const {
    data: syncJobs = [],
    isFetching: syncFetching,
    refetch: refetchSync
  } = useMenuSyncJobs(rid);

  const runPipelineMutation = useRunMenuPipeline(rid);

  const anyPipelineActive = pipelineJobs.some(isJobActive);
  const allPipelineCompleted =
    pipelineJobs.length > 0 &&
    pipelineJobs.every((j) => String(j?.status || '').toLowerCase() === 'completed');

  const latestSyncJob = syncJobs[0] || null;

  const handleRefresh = () => {
    refetchPipeline();
    refetchSync();
  };

  const handleRunPipeline = async () => {
    try {
      await runPipelineMutation.mutateAsync(['enrichment', 'categorization', 'guest-capacity']);
      message.success('Menu pipeline started');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to start pipeline';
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
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
            loading={pipelineFetching || syncFetching}
          >
            Refresh
          </Button>
          <Tooltip title={anyPipelineActive ? 'Pipeline is currently running' : ''}>
            <Button
              type='primary'
              icon={<PlayCircleOutlined />}
              onClick={handleRunPipeline}
              loading={runPipelineMutation.isPending}
              disabled={anyPipelineActive}
            >
              Run Pipeline
            </Button>
          </Tooltip>
        </Space>
      </div>

      {/* Completion Banner */}
      {allPipelineCompleted && (
        <Alert
          type='success'
          showIcon
          style={{ marginBottom: 16 }}
          message='Pipeline Completed — Review Menu Item Drafts'
          description='All AI enrichment, categorization, and guest capacity jobs have finished. Review and approve the staged drafts to publish them to the live menu.'
          action={
            <Button
              type='primary'
              icon={<ArrowRightOutlined />}
              onClick={() => navigate(`/restaurants/${rid}/menu-item-drafts`)}
            >
              Review Menu Item Drafts
            </Button>
          }
        />
      )}

      {/* Initial POS Sync Status */}
      {latestSyncJob && (
        <Card
          size='small'
          title='Initial Petpooja POS Sync'
          extra={renderStatusTag(latestSyncJob.status)}
          style={{ marginBottom: 16 }}
        >
          <Space size='large' wrap>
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
            description='No pipeline jobs found yet. Click "Run Pipeline" to enrich, categorize, and estimate guest capacity.'
          />
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {pipelineJobs.map((job, idx) => {
            const jobId = job._id || job.id || idx;
            const stage = job.params?.stage || job.stage || 'unknown';
            const status = String(job.status || '').toLowerCase();
            const processed = Number(job.progress?.processed ?? 0);
            const total = Number(job.progress?.total ?? 0);
            const failedProgress = Number(job.progress?.failed ?? 0);
            const percent = total > 0 ? Math.round((processed / total) * 100) : status === 'completed' ? 100 : 0;

            const resultSucceeded = job.result?.succeeded;
            const resultFailed = job.result?.failed;

            return (
              <Col xs={24} key={jobId}>
                <Card
                  title={
                    <Space>
                      <Text strong style={{ textTransform: 'capitalize' }}>
                        {String(stage).replace(/-/g, ' ')}
                      </Text>
                      <Text code style={{ fontSize: 12 }}>{stage}</Text>
                    </Space>
                  }
                  extra={renderStatusTag(job.status)}
                >
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text type='secondary'>
                        Processed: <Text strong>{processed}</Text> / {total}
                        {failedProgress > 0 && (
                          <Text type='danger' style={{ marginLeft: 12 }}>
                            Failed: {failedProgress}
                          </Text>
                        )}
                      </Text>
                      <Text type='secondary'>{percent}%</Text>
                    </div>
                    <Progress
                      percent={percent}
                      status={
                        status === 'failed'
                          ? 'exception'
                          : status === 'completed'
                            ? 'success'
                            : 'active'
                      }
                      showInfo={false}
                    />
                  </div>

                  <Space size='large' wrap style={{ fontSize: 13 }}>
                    {(resultSucceeded !== undefined || resultFailed !== undefined) && (
                      <div>
                        <Text type='secondary'>Result: </Text>
                        {resultSucceeded !== undefined && (
                          <Tag color='success'>{resultSucceeded} succeeded</Tag>
                        )}
                        {resultFailed !== undefined && Number(resultFailed) > 0 && (
                          <Tag color='error'>{resultFailed} failed</Tag>
                        )}
                      </div>
                    )}
                    <div>
                      <Text type='secondary'>Started: </Text>
                      <Text>{formatTime(job.startedAt || job.createdAt)}</Text>
                    </div>
                    <div>
                      <Text type='secondary'>Completed: </Text>
                      <Text>{formatTime(job.completedAt)}</Text>
                    </div>
                  </Space>

                  {job.error && (
                    <Alert
                      type='error'
                      showIcon
                      style={{ marginTop: 12 }}
                      message='Job Error'
                      description={typeof job.error === 'string' ? job.error : JSON.stringify(job.error)}
                    />
                  )}
                </Card>
              </Col>
            );
          })}
        </Row>
      )}
    </div>
  );
}
