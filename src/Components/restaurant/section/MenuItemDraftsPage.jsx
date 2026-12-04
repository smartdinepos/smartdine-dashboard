import { useState, useMemo, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Tag,
  Input,
  InputNumber,
  Select,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Row,
  Col,
  Divider,
  Collapse,
  Modal,
  Form,
  Progress,
  message
} from 'antd';
import {
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  CloseOutlined,
  ReloadOutlined,
  PlusOutlined,
  ThunderboltOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined
} from '@ant-design/icons';
import {
  useMenuItemDrafts,
  useApproveMenuItemDraft,
  useDiscardMenuItemDraft,
  useRunItemPipeline,
  usePipelineJobs,
  isJobActive,
  getDraftId
} from '../../../hooks/useMenuPipeline';
import { useCategories, useCreateCategory } from '../../../hooks/useCategories';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const FOOD_TYPE_COLORS = {
  veg: 'green',
  egg: 'gold',
  nonveg: 'red'
};

const CONFIDENCE_COLORS = {
  high: 'green',
  medium: 'orange',
  low: 'red'
};

const PIPELINE_STAGES = ['enrichment', 'categorization', 'guest-capacity'];

const STAGE_LABELS = {
  enrichment: 'Enrichment',
  categorization: 'Categorization',
  'guest-capacity': 'Guest Capacity'
};

function getStageStatusTag (status) {
  const s = String(status || '').toLowerCase();
  if (s === 'completed') return <Tag color='success' icon={<CheckCircleOutlined />}>Completed</Tag>;
  if (s === 'failed') return <Tag color='error' icon={<CloseCircleOutlined />}>Failed</Tag>;
  if (s === 'active' || s === 'processing') {
    return <Tag color='processing' icon={<SyncOutlined spin />}>Processing</Tag>;
  }
  if (s === 'queued' || s === 'waiting') {
    return <Tag color='default' icon={<ClockCircleOutlined />}>Queued</Tag>;
  }
  return <Tag color='default'>Pending</Tag>;
}

function getLatestItemRun (draft, pipelineJobs) {
  if (!Array.isArray(pipelineJobs) || pipelineJobs.length === 0) return null;
  const draftId = String(getDraftId(draft));
  const posId = draft.posId || draft.posItemId ? String(draft.posId || draft.posItemId) : null;

  const matching = pipelineJobs.filter((job) => {
    const posIds = job?.params?.menuItemPosIds;
    const itemIds = job?.params?.menuItemIds;
    if (posId && Array.isArray(posIds) && posIds.length === 1 && String(posIds[0]) === posId) {
      return true;
    }
    if (Array.isArray(itemIds) && itemIds.length === 1 && String(itemIds[0]) === draftId) {
      return true;
    }
    return false;
  });

  if (matching.length === 0) return null;

  // Group by flowId (or createdAt fallback) and pick the latest run
  const byRunKey = new Map();
  for (const job of matching) {
    const key = String(
      job.flowId || job.flow_id || job.createdAt || job.startedAt || job.id || ''
    );
    if (!byRunKey.has(key)) byRunKey.set(key, []);
    byRunKey.get(key).push(job);
  }

  let latestKey = null;
  let latestMs = -1;
  for (const [key, jobs] of byRunKey.entries()) {
    const ms = new Date(jobs[0]?.createdAt || jobs[0]?.startedAt || 0).getTime() || 0;
    if (ms >= latestMs) {
      latestMs = ms;
      latestKey = key;
    }
  }

  const runJobs = byRunKey.get(latestKey) || [];
  const stages = {};
  for (const j of runJobs) {
    const stage = j?.params?.stage || j?.stage;
    if (stage) stages[stage] = j;
  }

  return {
    key: latestKey,
    stages,
    isActive: runJobs.some(isJobActive),
    hasFailed: runJobs.some((j) => String(j.status || '').toLowerCase() === 'failed'),
    isCompleted:
      runJobs.length > 0 &&
      PIPELINE_STAGES.every((s) => String(stages[s]?.status || '').toLowerCase() === 'completed')
  };
}

function DraftCard ({
  draft,
  categoryMap,
  categoryOptions,
  onApprove,
  onDiscard,
  onAddCategory,
  onFetchAI,
  itemRun,
  showRunProgress,
  isApproving,
  isDiscarding,
  isFetchingAI
}) {
  const draftId = getDraftId(draft);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState(draft.name ?? '');
  const [description, setDescription] = useState(draft.description ?? '');
  const [categoryId, setCategoryId] = useState(draft.categoryId ?? null);
  const [servingsPerGuest, setServingsPerGuest] = useState(
    draft.guestCapacity?.servingsPerGuest ?? null
  );
  const [variations, setVariations] = useState(
    Array.isArray(draft.variations) ? draft.variations : []
  );

  const startEdit = () => {
    setName(draft.name ?? '');
    setDescription(draft.description ?? '');
    setCategoryId(draft.categoryId ?? null);
    setServingsPerGuest(draft.guestCapacity?.servingsPerGuest ?? null);
    setVariations(Array.isArray(draft.variations) ? draft.variations.map((v) => ({ ...v })) : []);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
  };

  const handleApproveClick = async () => {
    if (!editing) {
      await onApprove(draftId, undefined);
      return;
    }

    const body = {
      name: name.trim() || draft.name,
      description,
      ...(categoryId ? { categoryId } : {}),
      ...(servingsPerGuest != null
        ? { guestCapacity: Number(servingsPerGuest) }
        : {}),
      ...(Array.isArray(draft.variations) && draft.variations.length > 0
        ? { variations }
        : {})
    };

    await onApprove(draftId, body);
    setEditing(false);
  };

  const handleVariationChange = (idx, field, value) => {
    setVariations((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v))
    );
  };

  const foodTypeKey = String(draft.foodType || '').toLowerCase();
  const confidenceKey = String(draft.guestCapacity?.confidence || '').toLowerCase();
  const categoryName = draft.categoryId ? categoryMap.get(String(draft.categoryId)) : null;

  return (
    <Card
      style={{ marginBottom: 16 }}
      title={
        editing ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder='Menu item name'
            style={{ maxWidth: 420 }}
          />
        ) : (
          <Space wrap>
            <Text strong style={{ fontSize: 16 }}>
              {draft.name || 'Untitled Draft'}
            </Text>
            {draft.foodType && (
              <Tag color={FOOD_TYPE_COLORS[foodTypeKey] || 'default'}>
                {String(draft.foodType).toUpperCase()}
              </Tag>
            )}
            {draft.exclusivity && <Tag color='purple'>{draft.exclusivity}</Tag>}
            {draft.rating != null && <Tag color='blue'>Rating: {draft.rating}</Tag>}
          </Space>
        )
      }
      extra={
        <Space wrap>
          <Button
            size='small'
            icon={<ThunderboltOutlined />}
            loading={isFetchingAI || itemRun?.isActive}
            disabled={isApproving || isDiscarding}
            style={{
              color: '#389e0d',
              borderColor: '#95de64',
              backgroundColor: '#f6ffed'
            }}
            onClick={() => onFetchAI(draft)}
          >
            {itemRun?.isActive ? 'Regenerating…' : 'Regenerate AI'}
          </Button>
          {!editing ? (
            <Button
              size='small'
              icon={<EditOutlined />}
              onClick={startEdit}
              disabled={isApproving || isDiscarding || isFetchingAI}
            >
              Edit
            </Button>
          ) : (
            <Button
              size='small'
              icon={<CloseOutlined />}
              onClick={cancelEdit}
              disabled={isApproving || isDiscarding || isFetchingAI}
            >
              Cancel
            </Button>
          )}
          <Button
            type='primary'
            size='small'
            icon={<CheckOutlined />}
            loading={isApproving}
            disabled={isDiscarding || isFetchingAI}
            onClick={handleApproveClick}
          >
            {editing ? 'Save & Approve' : 'Approve'}
          </Button>
          <Popconfirm
            title='Discard this draft?'
            description='This will permanently remove the draft.'
            okText='Discard'
            okButtonProps={{ danger: true }}
            onConfirm={() => onDiscard(draftId)}
          >
            <Button
              danger
              size='small'
              icon={<DeleteOutlined />}
              loading={isDiscarding}
              disabled={isApproving || isFetchingAI}
            >
              Discard
            </Button>
          </Popconfirm>
        </Space>
      }
    >
      {/* Inline AI Regeneration Progress */}
      {itemRun && (itemRun.isActive || showRunProgress) && (
        <div
          style={{
            marginBottom: 14,
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid #d9f7be',
            backgroundColor: itemRun.hasFailed ? '#fff2f0' : '#f6ffed'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text strong style={{ fontSize: 13 }}>
              {itemRun.isActive
                ? 'AI Regeneration in Progress…'
                : itemRun.hasFailed
                  ? 'AI Regeneration Failed'
                  : 'AI Regeneration Completed'}
            </Text>
          </div>
          <Row gutter={[12, 8]}>
            {PIPELINE_STAGES.map((stageKey) => {
              const job = itemRun.stages[stageKey];
              const status = String(job?.status || 'pending').toLowerCase();
              const processed = Number(job?.progress?.processed ?? 0);
              const total = Number(job?.progress?.total ?? 0);
              const percent =
                total > 0
                  ? Math.round((processed / total) * 100)
                  : status === 'completed'
                    ? 100
                    : 0;
              return (
                <Col xs={24} sm={8} key={stageKey}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '6px 10px',
                      borderRadius: 6,
                      background: '#fff',
                      border: '1px solid #f0f0f0'
                    }}
                  >
                    <Progress
                      type='circle'
                      size={36}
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
                      format={() => (
                        <span style={{ fontSize: 10 }}>{percent}%</span>
                      )}
                    />
                    <div style={{ minWidth: 0 }}>
                      <Text strong style={{ fontSize: 12, display: 'block' }}>
                        {STAGE_LABELS[stageKey]}
                      </Text>
                      {getStageStatusTag(job?.status)}
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        </div>
      )}

      {/* Description */}
      <div style={{ marginBottom: 12 }}>
        <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
          Description
        </Text>
        {editing ? (
          <TextArea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='Item description'
          />
        ) : (
          <Paragraph style={{ marginBottom: 0 }}>
            {draft.description || <Text type='secondary'>No description</Text>}
          </Paragraph>
        )}
      </div>

      {/* Category & Guest Capacity */}
      <Row gutter={[16, 12]} style={{ marginBottom: 12 }}>
        <Col xs={24} md={12}>
          <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Category
          </Text>
          {editing ? (
            <div>
              <Select
                showSearch
                allowClear
                optionFilterProp='label'
                style={{ width: '100%' }}
                placeholder='Select category'
                value={categoryId || undefined}
                onChange={(val) => setCategoryId(val ?? null)}
                options={categoryOptions}
              />
              <Button
                type='link'
                size='small'
                icon={<PlusOutlined />}
                style={{ paddingLeft: 0, marginTop: 4 }}
                onClick={() => onAddCategory?.((newCatId) => setCategoryId(newCatId))}
              >
                Add Category
              </Button>
            </div>
          ) : (
            <Space wrap>
              {categoryName ? (
                <Tag color='geekblue'>{categoryName}</Tag>
              ) : draft.categoryId ? (
                <Text code>{String(draft.categoryId)}</Text>
              ) : (
                <Text type='secondary'>Uncategorized</Text>
              )}
            </Space>
          )}
        </Col>

        <Col xs={24} md={12}>
          <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Guest Capacity (Servings / Guest)
          </Text>
          {editing ? (
            <InputNumber
              min={0.1}
              step={0.1}
              value={servingsPerGuest}
              onChange={(val) => setServingsPerGuest(val)}
              style={{ width: 160 }}
            />
          ) : (
            <Space wrap>
              <Text strong>
                {draft.guestCapacity?.servingsPerGuest ?? '-'}
              </Text>
              {draft.guestCapacity?.confidence && (
                <Tag color={CONFIDENCE_COLORS[confidenceKey] || 'default'}>
                  Confidence: {draft.guestCapacity.confidence}
                </Tag>
              )}
            </Space>
          )}
          {draft.guestCapacity?.reasoning && (
            <Text type='secondary' style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
              {draft.guestCapacity.reasoning}
            </Text>
          )}
        </Col>
      </Row>

      {/* Variations (if present) */}
      {Array.isArray(draft.variations) && draft.variations.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Variations
          </Text>
          {editing ? (
            <Space direction='vertical' style={{ width: '100%' }}>
              {variations.map((v, idx) => (
                <Space key={v._id || v.id || idx} wrap>
                  <Input
                    size='small'
                    value={v.name ?? ''}
                    placeholder='Variation name'
                    onChange={(e) => handleVariationChange(idx, 'name', e.target.value)}
                  />
                  <InputNumber
                    size='small'
                    min={0}
                    value={v.price}
                    placeholder='Price'
                    onChange={(val) => handleVariationChange(idx, 'price', val)}
                  />
                </Space>
              ))}
            </Space>
          ) : (
            <Space wrap>
              {draft.variations.map((v, idx) => (
                <Tag key={v._id || v.id || idx}>
                  {v.name || 'Option'}
                  {v.price != null ? ` — ₹${v.price}` : ''}
                </Tag>
              ))}
            </Space>
          )}
        </div>
      )}

      {/* Labels & Ingredients */}
      {(Array.isArray(draft.labels) && draft.labels.length > 0) ||
      (Array.isArray(draft.ingredients) && draft.ingredients.length > 0) ? (
        <Row gutter={[16, 8]} style={{ marginBottom: 12 }}>
          {Array.isArray(draft.labels) && draft.labels.length > 0 && (
            <Col xs={24} md={12}>
              <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                Labels
              </Text>
              <Space wrap size={[4, 4]}>
                {draft.labels.map((lbl, i) => (
                  <Tag key={i}>{typeof lbl === 'string' ? lbl : lbl?.name || JSON.stringify(lbl)}</Tag>
                ))}
              </Space>
            </Col>
          )}
          {Array.isArray(draft.ingredients) && draft.ingredients.length > 0 && (
            <Col xs={24} md={12}>
              <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                Ingredients
              </Text>
              <Space wrap size={[4, 4]}>
                {draft.ingredients.map((ing, i) => (
                  <Tag key={i} color='default'>
                    {typeof ing === 'string' ? ing : ing?.name || JSON.stringify(ing)}
                  </Tag>
                ))}
              </Space>
            </Col>
          )}
        </Row>
      ) : null}

      {/* Overall AI Reasoning */}
      {draft.reasoning && (
        <>
          <Divider style={{ margin: '10px 0' }} />
          <div>
            <Text type='secondary' style={{ fontSize: 12, display: 'block', marginBottom: 2 }}>
              AI Reasoning
            </Text>
            <Text type='secondary' style={{ fontSize: 13 }}>
              {draft.reasoning}
            </Text>
          </div>
        </>
      )}
    </Card>
  );
}

export default function MenuItemDraftsPage () {
  const { rid } = useParams();
  const [busyDraftId, setBusyDraftId] = useState(null);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [categoryForm] = Form.useForm();
  const selectedType = Form.useWatch('type', categoryForm);
  const onCategoryCreatedRef = useRef(null);

  const {
    data: drafts = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch
  } = useMenuItemDrafts(rid);

  const { data: pipelineJobs = [] } = usePipelineJobs(rid);
  const { data: categories = [] } = useCategories(rid);

  const approveMutation = useApproveMenuItemDraft(rid);
  const discardMutation = useDiscardMenuItemDraft(rid);
  const runItemPipelineMutation = useRunItemPipeline(rid);
  const createCategoryMutation = useCreateCategory();

  const [trackedDraftIds, setTrackedDraftIds] = useState({});
  const hadActiveItemJobRef = useRef(false);

  const hasActiveSingleItemJob = useMemo(
    () =>
      pipelineJobs.some(
        (j) =>
          isJobActive(j) &&
          (j?.params?.menuItemPosIds?.length === 1 || j?.params?.menuItemIds?.length === 1)
      ),
    [pipelineJobs]
  );

  useEffect(() => {
    if (hadActiveItemJobRef.current && !hasActiveSingleItemJob) {
      refetch();
    }
    hadActiveItemJobRef.current = hasActiveSingleItemJob;
  }, [hasActiveSingleItemJob, refetch]);

  const { categoryMap, categoryOrderMap, categoryOptions, parentCategoryOptions } = useMemo(() => {
    const map = new Map();
    const orderMap = new Map();
    const opts = [];
    const parentOpts = [];
    const sortedCats = [...categories].sort((a, b) => {
      const orderA = Number.isFinite(Number(a?.displayOrder))
        ? Number(a.displayOrder)
        : Number.MAX_SAFE_INTEGER;
      const orderB = Number.isFinite(Number(b?.displayOrder))
        ? Number(b.displayOrder)
        : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return String(a?.name || '').localeCompare(String(b?.name || ''));
    });

    for (const c of sortedCats) {
      const id = String(c._id || c.id || '');
      if (!id) continue;
      const label = c.name || id;
      map.set(id, label);
      orderMap.set(
        id,
        Number.isFinite(Number(c?.displayOrder)) ? Number(c.displayOrder) : Number.MAX_SAFE_INTEGER
      );
      opts.push({ value: id, label });
      if (c.type === 'parent') {
        parentOpts.push({ value: id, label });
      }
    }
    return {
      categoryMap: map,
      categoryOrderMap: orderMap,
      categoryOptions: opts,
      parentCategoryOptions: parentOpts
    };
  }, [categories]);

  const groupedDrafts = useMemo(() => {
    const groups = new Map();
    for (const draft of drafts) {
      const rawCatId = draft.categoryId ? String(draft.categoryId) : '__uncategorized__';
      if (!groups.has(rawCatId)) {
        const label =
          rawCatId === '__uncategorized__'
            ? 'Uncategorized'
            : categoryMap.get(rawCatId) || draft.categoryName || rawCatId;
        groups.set(rawCatId, { key: rawCatId, label, drafts: [] });
      }
      groups.get(rawCatId).drafts.push(draft);
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (a.key === '__uncategorized__') return 1;
      if (b.key === '__uncategorized__') return -1;
      const orderA = categoryOrderMap.get(a.key) ?? Number.MAX_SAFE_INTEGER;
      const orderB = categoryOrderMap.get(b.key) ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.label.localeCompare(b.label);
    });
  }, [drafts, categoryMap, categoryOrderMap]);

  const [activeCategoryKeys, setActiveCategoryKeys] = useState(null);
  const resolvedActiveKeys =
    activeCategoryKeys !== null
      ? activeCategoryKeys
      : groupedDrafts.length > 0
        ? [groupedDrafts[0].key]
        : [];

  const handleApprove = async (draftId, body) => {
    setBusyDraftId(draftId);
    try {
      await approveMutation.mutateAsync({ draftId, body });
      message.success('Draft approved and published');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to approve draft';
      message.error(errMsg);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleDiscard = async (draftId) => {
    setBusyDraftId(draftId);
    try {
      await discardMutation.mutateAsync(draftId);
      message.success('Draft discarded');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to discard draft';
      message.error(errMsg);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleFetchAI = async (draft) => {
    const draftId = getDraftId(draft);
    const posId = draft.posId || draft.posItemId;
    const payload = {
      ...(posId ? { menuItemPosIds: [String(posId)] } : { menuItemIds: [String(draftId)] }),
      stages: ['enrichment', 'categorization', 'guest-capacity']
    };
    setBusyDraftId(draftId);
    setTrackedDraftIds((prev) => ({ ...prev, [String(draftId)]: true }));
    try {
      await runItemPipelineMutation.mutateAsync(payload);
      message.success('AI regeneration started');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to queue AI job';
      message.error(errMsg);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleCreateCategory = async () => {
    try {
      const values = await categoryForm.validateFields();
      const payload = {
        name: values.name.trim(),
        ...(values.description?.trim() ? { description: values.description.trim() } : {}),
        type: values.type || 'child',
        ...(values.displayOrder != null ? { displayOrder: Number(values.displayOrder) } : {}),
        parentCategoryId: values.type === 'parent' ? null : values.parentCategoryId || null,
        pairedCategoryIds: Array.isArray(values.pairedCategoryIds) ? values.pairedCategoryIds : [],
        pairingStatus:
          values.pairingStatus ||
          (Array.isArray(values.pairedCategoryIds) && values.pairedCategoryIds.length > 0
            ? 'completed'
            : 'pending'),
        status: values.status || 'active'
      };
      const createdRes = await createCategoryMutation.mutateAsync({ restaurantId: rid, data: payload });
      const createdCat = createdRes?.data?.category ?? createdRes?.category ?? createdRes;
      const createdCatId = createdCat?.id || createdCat?._id;
      if (createdCatId && onCategoryCreatedRef.current) {
        onCategoryCreatedRef.current(String(createdCatId));
      }
      onCategoryCreatedRef.current = null;
      message.success('Category created');
      setAddCategoryOpen(false);
      categoryForm.resetFields();
    } catch (err) {
      if (err?.errorFields) return;
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to create category';
      message.error(errMsg);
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
            Menu Item Drafts ({drafts.length})
          </Title>
          <Text type='secondary'>
            Review AI-enriched menu items, edit if needed, and approve to publish live.
          </Text>
        </div>

        <Space wrap>
          <Button
            type='primary'
            icon={<PlusOutlined />}
            onClick={() => {
              onCategoryCreatedRef.current = null;
              categoryForm.resetFields();
              setAddCategoryOpen(true);
            }}
          >
            Add Category
          </Button>
          {groupedDrafts.length > 1 && (
            <Button
              onClick={() =>
                setActiveCategoryKeys(
                  resolvedActiveKeys.length === groupedDrafts.length
                    ? []
                    : groupedDrafts.map((g) => g.key)
                )
              }
            >
              {resolvedActiveKeys.length === groupedDrafts.length ? 'Collapse All' : 'Expand All'}
            </Button>
          )}
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
            Refresh
          </Button>
        </Space>
      </div>

      {isError && (
        <Alert
          type='error'
          showIcon
          style={{ marginBottom: 16 }}
          message='Failed to load menu item drafts'
          description={error?.response?.data?.message || error?.message}
        />
      )}

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size='large' />
        </div>
      ) : drafts.length === 0 ? (
        <Card>
          <Empty description='No pending menu item drafts to review.' />
        </Card>
      ) : (
        <Collapse
          activeKey={resolvedActiveKeys}
          onChange={(keys) => setActiveCategoryKeys(Array.isArray(keys) ? keys : [keys])}
          items={groupedDrafts.map((group) => ({
            key: group.key,
            label: (
              <Space>
                <Text strong>{group.label}</Text>
                <Tag color='geekblue'>{group.drafts.length}</Tag>
              </Space>
            ),
            children: group.drafts.map((draft) => {
              const draftId = getDraftId(draft);
              const isBusy = String(busyDraftId) === String(draftId);
              const itemRun = getLatestItemRun(draft, pipelineJobs);
              return (
                <DraftCard
                  key={draftId}
                  draft={draft}
                  categoryMap={categoryMap}
                  categoryOptions={categoryOptions}
                  onApprove={handleApprove}
                  onDiscard={handleDiscard}
                  onFetchAI={handleFetchAI}
                  itemRun={itemRun}
                  showRunProgress={Boolean(trackedDraftIds[String(draftId)])}
                  onAddCategory={(cb) => {
                    onCategoryCreatedRef.current = cb;
                    categoryForm.resetFields();
                    setAddCategoryOpen(true);
                  }}
                  isApproving={isBusy && approveMutation.isPending}
                  isDiscarding={isBusy && discardMutation.isPending}
                  isFetchingAI={isBusy && runItemPipelineMutation.isPending}
                />
              );
            })
          }))}
        />
      )}

      <Modal
        title='Add Category'
        open={addCategoryOpen}
        onOk={handleCreateCategory}
        onCancel={() => {
          onCategoryCreatedRef.current = null;
          setAddCategoryOpen(false);
          categoryForm.resetFields();
        }}
        okText='Create Category'
        confirmLoading={createCategoryMutation.isPending}
        destroyOnClose
      >
        <Form
          form={categoryForm}
          layout='vertical'
          initialValues={{
            type: 'child',
            pairingStatus: 'pending',
            status: 'active',
            pairedCategoryIds: []
          }}
        >
          <Form.Item
            name='name'
            label='Name'
            rules={[
              { required: true, message: 'Category name is required' },
              { whitespace: true, message: 'Category name cannot be empty' }
            ]}
          >
            <Input placeholder='e.g. Beverages' />
          </Form.Item>

          <Form.Item name='description' label='Description'>
            <TextArea rows={2} placeholder='Refreshing hot and cold beverages.' />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name='type' label='Type'>
                <Select
                  options={[
                    { value: 'child', label: 'Child' },
                    { value: 'parent', label: 'Parent' }
                  ]}
                  onChange={(val) => {
                    if (val === 'parent') {
                      categoryForm.setFieldValue('parentCategoryId', null);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='displayOrder' label='Display Order'>
                <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder='1' />
              </Form.Item>
            </Col>
          </Row>

          {selectedType !== 'parent' && (
            <Form.Item name='parentCategoryId' label='Parent Category (Optional)'>
              <Select
                allowClear
                showSearch
                optionFilterProp='label'
                placeholder='Select parent category'
                options={parentCategoryOptions}
              />
            </Form.Item>
          )}

          <Form.Item name='pairedCategoryIds' label='Paired Categories (Optional)'>
            <Select
              mode='multiple'
              allowClear
              showSearch
              optionFilterProp='label'
              placeholder='Select companion categories'
              options={categoryOptions}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name='pairingStatus' label='Pairing Status'>
                <Select
                  options={[
                    { value: 'pending', label: 'Pending' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'skipped', label: 'Skipped' }
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name='status' label='Status'>
                <Select
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' }
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
