import { useState, useMemo, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Tag,
  Select,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Progress,
  Tabs,
  message
} from 'antd';
import {
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  CloseOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  SaveOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  useCategoryPairingDrafts,
  useCategoryPairingJobs,
  useRunCategoryPairingJob,
  useApproveCategoryPairingDraft,
  useDiscardCategoryPairingDraft,
  isJobActive,
  getDraftId
} from '../../../hooks/useMenuPipeline';
import { useCategories, useUpdateCategory } from '../../../hooks/useCategories';

const { Title, Text } = Typography;

function extractId (val) {
  if (!val) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    return String(val._id || val.id || val.$oid || val.categoryId || '');
  }
  return '';
}

function resolveCategoryLabel (val, categoryMap) {
  if (val && typeof val === 'object' && val.name) return val.name;
  const id = extractId(val);
  return categoryMap.get(id) || id || 'Unknown';
}

function formatTime (val) {
  if (!val) return '-';
  const d = dayjs(val);
  return d.isValid() ? d.format('MMM D, YYYY HH:mm:ss') : String(val);
}

function renderStatusTag (status) {
  const s = String(status || '').toLowerCase();
  if (s === 'completed') return <Tag color='success' icon={<CheckCircleOutlined />}>Completed</Tag>;
  if (s === 'failed') return <Tag color='error' icon={<CloseCircleOutlined />}>Failed</Tag>;
  if (s === 'active' || s === 'processing') {
    return <Tag color='processing' icon={<SyncOutlined spin />}>Processing</Tag>;
  }
  if (s === 'queued' || s === 'waiting') {
    return <Tag color='default' icon={<ClockCircleOutlined />}>Queued</Tag>;
  }
  return <Tag>{status || 'Unknown'}</Tag>;
}

function CategoryDraftCard ({
  draft,
  categoryMap,
  categoryOptions,
  onApprove,
  onDiscard,
  isApproving,
  isDiscarding
}) {
  const draftId = getDraftId(draft);
  const baseCatId = extractId(draft.categoryId);
  const baseCatName = resolveCategoryLabel(draft.categoryId, categoryMap) || 'Unknown Category';
  const [editing, setEditing] = useState(false);
  const [pairedIds, setPairedIds] = useState(
    Array.isArray(draft.pairedCategoryIds)
      ? draft.pairedCategoryIds.map(extractId).filter(Boolean)
      : []
  );

  const selectableOptions = useMemo(
    () => categoryOptions.filter((opt) => String(opt.value) !== baseCatId),
    [categoryOptions, baseCatId]
  );

  const startEdit = () => {
    setPairedIds(
      Array.isArray(draft.pairedCategoryIds)
        ? draft.pairedCategoryIds.map(extractId).filter(Boolean)
        : []
    );
    setEditing(true);
  };

  const handleApproveClick = async () => {
    if (!editing) {
      await onApprove(draftId, undefined);
      return;
    }
    await onApprove(draftId, { pairedCategoryIds: pairedIds });
    setEditing(false);
  };

  const proposedIds = Array.isArray(draft.pairedCategoryIds) ? draft.pairedCategoryIds : [];

  return (
    <Card
      style={{ marginBottom: 12 }}
      title={
        <Space wrap>
          <Text strong>{baseCatName}</Text>
          {baseCatId && <Text code style={{ fontSize: 11 }}>{baseCatId}</Text>}
        </Space>
      }
      extra={
        <Space wrap>
          {!editing ? (
            <Button
              size='small'
              icon={<EditOutlined />}
              onClick={startEdit}
              disabled={isApproving || isDiscarding}
            >
              Edit
            </Button>
          ) : (
            <Button
              size='small'
              icon={<CloseOutlined />}
              onClick={() => setEditing(false)}
              disabled={isApproving || isDiscarding}
            >
              Cancel
            </Button>
          )}
          <Button
            type='primary'
            size='small'
            icon={<CheckOutlined />}
            loading={isApproving}
            disabled={isDiscarding}
            onClick={handleApproveClick}
          >
            {editing ? 'Save & Approve' : 'Approve'}
          </Button>
          <Popconfirm
            title='Discard this category pairing draft?'
            okText='Discard'
            okButtonProps={{ danger: true }}
            onConfirm={() => onDiscard(draftId)}
          >
            <Button
              danger
              size='small'
              icon={<DeleteOutlined />}
              loading={isDiscarding}
              disabled={isApproving}
            >
              Discard
            </Button>
          </Popconfirm>
        </Space>
      }
    >
      <div style={{ marginBottom: 10 }}>
        <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
          Paired Categories
        </Text>
        {editing ? (
          <Select
            mode='multiple'
            allowClear
            showSearch
            optionFilterProp='label'
            style={{ width: '100%' }}
            placeholder='Select companion categories'
            value={pairedIds}
            onChange={(vals) => setPairedIds(vals.map(String))}
            options={selectableOptions}
          />
        ) : proposedIds.length === 0 ? (
          <Text type='secondary'>No companion categories proposed (will mark as skipped)</Text>
        ) : (
          <Space wrap size={[6, 6]}>
            {proposedIds.map((pid, idx) => {
              const id = extractId(pid);
              return (
                <Tag key={id || idx} color='geekblue'>
                  {resolveCategoryLabel(pid, categoryMap)}
                </Tag>
              );
            })}
          </Space>
        )}
      </div>

      {draft.reasoning && (
        <div>
          <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 2 }}>
            AI Reasoning
          </Text>
          <Text type='secondary' style={{ fontSize: 13 }}>{draft.reasoning}</Text>
        </div>
      )}
    </Card>
  );
}

function ManualCategoryRow ({
  category,
  categoryOptions,
  onSave,
  onRunAI,
  isSaving,
  isRunningAI
}) {
  const catId = extractId(category._id || category.id);
  const initialPaired = useMemo(
    () => (
      Array.isArray(category.pairedCategoryIds)
        ? category.pairedCategoryIds.map(extractId).filter(Boolean)
        : []
    ),
    [category.pairedCategoryIds]
  );

  const [pairedIds, setPairedIds] = useState(initialPaired);

  useEffect(() => {
    setPairedIds(initialPaired);
  }, [initialPaired]);

  const isDirty =
    pairedIds.length !== initialPaired.length ||
    pairedIds.some((id, idx) => id !== initialPaired[idx]);

  const selectableOptions = useMemo(
    () => categoryOptions.filter((opt) => String(opt.value) !== catId),
    [categoryOptions, catId]
  );

  const pairingStatus = String(category.pairingStatus || 'pending').toLowerCase();
  const statusColor =
    pairingStatus === 'completed' ? 'green' : pairingStatus === 'skipped' ? 'default' : 'orange';

  return (
    <Card
      size='small'
      style={{ marginBottom: 12 }}
      title={
        <Space wrap>
          <Text strong>{category.name || catId}</Text>
          <Tag color={statusColor}>{pairingStatus}</Tag>
          {category.source && <Tag>{category.source}</Tag>}
        </Space>
      }
      extra={
        <Space wrap>
          <Button
            size='small'
            icon={<ThunderboltOutlined />}
            loading={isRunningAI}
            disabled={isSaving}
            style={{
              color: '#389e0d',
              borderColor: '#95de64',
              backgroundColor: '#f6ffed'
            }}
            onClick={() => onRunAI(catId)}
          >
            AI Suggest
          </Button>
          <Button
            type='primary'
            size='small'
            icon={<SaveOutlined />}
            loading={isSaving}
            disabled={!isDirty || isRunningAI}
            onClick={() => onSave(catId, pairedIds)}
          >
            Save
          </Button>
        </Space>
      }
    >
      <Select
        mode='multiple'
        allowClear
        showSearch
        optionFilterProp='label'
        style={{ width: '100%' }}
        placeholder='Select paired companion categories...'
        value={pairedIds}
        onChange={(vals) => setPairedIds(vals.map(String))}
        options={selectableOptions}
      />
    </Card>
  );
}

export default function CategoryPairingsPage () {
  const { rid } = useParams();
  const [busyDraftId, setBusyDraftId] = useState(null);
  const [busyCatId, setBusyCatId] = useState(null);
  const [selectedBaseIds, setSelectedBaseIds] = useState([]);

  const {
    data: drafts = [],
    isLoading: draftsLoading,
    isFetching: draftsFetching,
    isError: draftsError,
    error: draftsErrObj,
    refetch: refetchDrafts
  } = useCategoryPairingDrafts(rid);

  const {
    data: jobs = [],
    isLoading: jobsLoading,
    isFetching: jobsFetching,
    isError: jobsError,
    error: jobsErrObj,
    refetch: refetchJobs
  } = useCategoryPairingJobs(rid);

  const { data: categories = [], isLoading: catsLoading } = useCategories(rid);

  const runJobMutation = useRunCategoryPairingJob(rid);
  const approveDraftMutation = useApproveCategoryPairingDraft(rid);
  const discardDraftMutation = useDiscardCategoryPairingDraft(rid);
  const updateCategoryMutation = useUpdateCategory();

  const anyJobActive = jobs.some(isJobActive);
  const hadActiveJobRef = useRef(false);

  useEffect(() => {
    if (hadActiveJobRef.current && !anyJobActive) {
      refetchDrafts();
    }
    hadActiveJobRef.current = anyJobActive;
  }, [anyJobActive, refetchDrafts]);

  const { categoryMap, categoryOptions, childCategories } = useMemo(() => {
    const map = new Map();
    const opts = [];
    const children = [];
    for (const c of categories) {
      const id = String(c._id || c.id || '');
      if (!id) continue;
      const label = c.name || id;
      map.set(id, label);
      const isChildActive =
        String(c.status || 'active').toLowerCase() === 'active' &&
        String(c.type || 'child').toLowerCase() !== 'parent';
      if (isChildActive) {
        opts.push({ value: id, label });
        children.push(c);
      }
    }
    return { categoryMap: map, categoryOptions: opts, childCategories: children };
  }, [categories]);

  const handleRunPairingJob = async (baseCategoryIds) => {
    if (!Array.isArray(baseCategoryIds) || baseCategoryIds.length === 0) {
      message.warning('Select at least one category');
      return;
    }
    try {
      await runJobMutation.mutateAsync(baseCategoryIds);
      message.success('Category pairing job queued');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to queue pairing job';
      message.error(errMsg);
    }
  };

  const handleApproveDraft = async (draftId, body) => {
    setBusyDraftId(draftId);
    try {
      await approveDraftMutation.mutateAsync({ draftId, body });
      message.success('Category pairing approved');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to approve draft';
      message.error(errMsg);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleDiscardDraft = async (draftId) => {
    setBusyDraftId(draftId);
    try {
      await discardDraftMutation.mutateAsync(draftId);
      message.success('Category pairing draft discarded');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to discard draft';
      message.error(errMsg);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleManualSave = async (categoryId, pairedCategoryIds) => {
    setBusyCatId(categoryId);
    try {
      await updateCategoryMutation.mutateAsync({
        restaurantId: rid,
        categoryId,
        data: {
          pairedCategoryIds,
          pairingStatus: pairedCategoryIds.length > 0 ? 'completed' : 'skipped'
        }
      });
      message.success('Category pairings saved');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to save pairings';
      message.error(errMsg);
    } finally {
      setBusyCatId(null);
    }
  };

  const handleSingleCategoryAI = async (categoryId) => {
    setBusyCatId(categoryId);
    try {
      await runJobMutation.mutateAsync([categoryId]);
      message.success('AI pairing job queued for category');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to queue AI pairing';
      message.error(errMsg);
    } finally {
      setBusyCatId(null);
    }
  };

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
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
            Category Pairings ({drafts.length} pending)
          </Title>
          <Text type='secondary'>
            Review AI-suggested category pairings or configure companion categories manually.
          </Text>
        </div>

        <Button
          icon={<ReloadOutlined />}
          onClick={() => {
            refetchDrafts();
            refetchJobs();
          }}
          loading={draftsFetching || jobsFetching}
        >
          Refresh
        </Button>
      </div>

      <Tabs
        defaultActiveKey='drafts'
        items={[
          {
            key: 'drafts',
            label: `AI Pairing Drafts (${drafts.length})`,
            children: (
              <div>
                {/* Trigger AI Category Pairing */}
                <Card size='small' title='Generate AI Category Pairings' style={{ marginBottom: 16 }}>
                  <Space.Compact style={{ width: '100%' }}>
                    <Select
                      mode='multiple'
                      allowClear
                      showSearch
                      optionFilterProp='label'
                      style={{ flex: 1 }}
                      placeholder='Select base categories to pair...'
                      value={selectedBaseIds}
                      onChange={(vals) => setSelectedBaseIds(vals.map(String))}
                      options={categoryOptions}
                    />
                    <Button
                      type='primary'
                      icon={<ThunderboltOutlined />}
                      loading={runJobMutation.isPending}
                      disabled={selectedBaseIds.length === 0 || anyJobActive}
                      onClick={() => handleRunPairingJob(selectedBaseIds)}
                    >
                      Run AI Pairing
                    </Button>
                  </Space.Compact>
                </Card>

                {draftsError && (
                  <Alert
                    type='error'
                    showIcon
                    style={{ marginBottom: 16 }}
                    message='Failed to load category pairing drafts'
                    description={draftsErrObj?.response?.data?.message || draftsErrObj?.message}
                  />
                )}

                {draftsLoading ? (
                  <div style={{ textAlign: 'center', padding: 48 }}>
                    <Spin size='large' />
                  </div>
                ) : drafts.length === 0 ? (
                  <Card>
                    <Empty description='No pending category pairing drafts.' />
                  </Card>
                ) : (
                  drafts.map((draft) => {
                    const draftId = getDraftId(draft);
                    const isBusy = String(busyDraftId) === String(draftId);
                    return (
                      <CategoryDraftCard
                        key={draftId}
                        draft={draft}
                        categoryMap={categoryMap}
                        categoryOptions={categoryOptions}
                        onApprove={handleApproveDraft}
                        onDiscard={handleDiscardDraft}
                        isApproving={isBusy && approveDraftMutation.isPending}
                        isDiscarding={isBusy && discardDraftMutation.isPending}
                      />
                    );
                  })
                )}
              </div>
            )
          },
          {
            key: 'manual',
            label: `Manual Pairings (${childCategories.length})`,
            children: catsLoading ? (
              <div style={{ textAlign: 'center', padding: 48 }}>
                <Spin size='large' />
              </div>
            ) : childCategories.length === 0 ? (
              <Card>
                <Empty description='No active child categories found.' />
              </Card>
            ) : (
              childCategories.map((cat) => {
                const catId = String(cat._id || cat.id || '');
                const isBusy = String(busyCatId) === catId;
                return (
                  <ManualCategoryRow
                    key={catId}
                    category={cat}
                    categoryOptions={categoryOptions}
                    onSave={handleManualSave}
                    onRunAI={handleSingleCategoryAI}
                    isSaving={isBusy && updateCategoryMutation.isPending}
                    isRunningAI={isBusy && runJobMutation.isPending}
                  />
                );
              })
            )
          },
          {
            key: 'jobs',
            label: (
              <Space size={6}>
                <span>{`Pairing Jobs (${jobs.length})`}</span>
                {anyJobActive && <Tag color='processing' style={{ marginInlineEnd: 0 }}>Live</Tag>}
              </Space>
            ),
            children: (
              <div>
                {jobsError && (
                  <Alert
                    type='error'
                    showIcon
                    style={{ marginBottom: 16 }}
                    message='Failed to load category pairing jobs'
                    description={jobsErrObj?.response?.data?.message || jobsErrObj?.message}
                  />
                )}
                {jobsLoading ? (
                  <div style={{ textAlign: 'center', padding: 48 }}>
                    <Spin size='large' />
                  </div>
                ) : jobs.length === 0 ? (
                  <Card>
                    <Empty description='No category pairing jobs found yet.' />
                  </Card>
                ) : (
                  jobs.map((job, idx) => {
                    const jobId = job.id || job._id || idx;
                    const status = String(job.status || '').toLowerCase();
                    const processed = Number(job.progress?.processed ?? 0);
                    const total = Number(job.progress?.total ?? 0);
                    const failedProgress = Number(job.progress?.failed ?? 0);
                    const percent =
                      total > 0
                        ? Math.round((processed / total) * 100)
                        : status === 'completed'
                          ? 100
                          : 0;
                    const baseIds = Array.isArray(job.params?.baseCategoryIds)
                      ? job.params.baseCategoryIds
                      : [];
                    const failedCatIds = Array.isArray(job.result?.failedCategoryIds)
                      ? job.result.failedCategoryIds
                      : [];

                    return (
                      <Card
                        key={jobId}
                        size='small'
                        style={{ marginBottom: 12 }}
                        title={
                          <Space wrap>
                            <Text strong>Job</Text>
                            <Text code style={{ fontSize: 12 }}>{String(jobId)}</Text>
                            {job.params?.options?.force && <Tag color='purple'>force</Tag>}
                          </Space>
                        }
                        extra={renderStatusTag(job.status)}
                      >
                        {baseIds.length > 0 && (
                          <div style={{ marginBottom: 10 }}>
                            <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                              Base Categories ({baseIds.length})
                            </Text>
                            <Space wrap size={[4, 4]}>
                              {baseIds.map((cid) => (
                                <Tag key={String(cid)} color='geekblue'>
                                  {categoryMap.get(String(cid)) || String(cid)}
                                </Tag>
                              ))}
                            </Space>
                          </div>
                        )}

                        <div style={{ marginBottom: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <Text type='secondary' style={{ fontSize: 12 }}>
                              Processed: <Text strong>{processed}</Text> / {total || '?'}
                              {failedProgress > 0 && (
                                <Text type='danger' style={{ marginLeft: 10 }}>
                                  Failed: {failedProgress}
                                </Text>
                              )}
                            </Text>
                            <Text type='secondary' style={{ fontSize: 12 }}>{percent}%</Text>
                          </div>
                          <Progress
                            percent={percent}
                            size='small'
                            showInfo={false}
                            status={
                              status === 'failed'
                                ? 'exception'
                                : status === 'completed'
                                  ? 'success'
                                  : 'active'
                            }
                          />
                        </div>

                        <Space size='large' wrap style={{ fontSize: 12 }}>
                          {(job.result?.succeeded != null || job.result?.failed != null) && (
                            <div>
                              <Text type='secondary'>Result: </Text>
                              {job.result?.succeeded != null && (
                                <Tag color='success'>{job.result.succeeded} succeeded</Tag>
                              )}
                              {job.result?.failed > 0 && (
                                <Tag color='error'>{job.result.failed} failed</Tag>
                              )}
                            </div>
                          )}
                          <div>
                            <Text type='secondary'>Created: </Text>
                            <Text>{formatTime(job.createdAt)}</Text>
                          </div>
                          <div>
                            <Text type='secondary'>Started: </Text>
                            <Text>{formatTime(job.startedAt)}</Text>
                          </div>
                          <div>
                            <Text type='secondary'>Completed: </Text>
                            <Text>{formatTime(job.completedAt)}</Text>
                          </div>
                        </Space>

                        {failedCatIds.length > 0 && (
                          <div style={{ marginTop: 8 }}>
                            <Text type='danger' style={{ fontSize: 12 }}>
                              Failed Categories:{' '}
                              {failedCatIds.map((cid) => categoryMap.get(String(cid)) || String(cid)).join(', ')}
                            </Text>
                          </div>
                        )}

                        {job.error && (
                          <Alert
                            type='error'
                            showIcon
                            style={{ marginTop: 10 }}
                            message='Job Error'
                            description={
                              typeof job.error === 'string' ? job.error : JSON.stringify(job.error)
                            }
                          />
                        )}
                      </Card>
                    );
                  })
                )}
              </div>
            )
          }
        ]}
      />
    </div>
  );
}
