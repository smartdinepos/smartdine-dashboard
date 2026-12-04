import { useState, useMemo, useEffect } from 'react';
import {
  Collapse, Row, Col, Card, Tag, Typography, Space, Button,
  Skeleton, Empty, message, Select
} from 'antd';
import {
  EditOutlined,
  ArrowUpOutlined,
  PictureOutlined,
  VideoCameraOutlined,
  StarFilled,
  StarOutlined,
  TrophyOutlined,
  AppstoreOutlined
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useMenuItems, useUpdateMenuItem } from '../../../hooks/useMenuItems';
import { useCategories } from '../../../hooks/useCategories';
import MenuItemEditModal from './MenuItemEditModal';
import { getPrimaryMenuUrl } from '../../../utils/images';

const { Title, Text, Paragraph } = Typography;

const normalizeId = (val) => (val === undefined || val === null ? '' : String(val).trim());

function TagPill({ text }) {
  const raw = String(text || '');
  const t = raw.toLowerCase().trim();
  const isNonVeg =
    /(^|\W)non[\s-]*veg/i.test(raw) || t.includes('non-vegetarian') || t.includes('non vegetarian');
  const isVeg = !isNonVeg && (t.includes('veg') || t.includes('vegetarian'));
  const isBestseller = t.includes('bestseller');
  const color = isNonVeg ? 'red' : isVeg ? 'green' : isBestseller ? 'gold' : 'blue';
  return <Tag color={color} style={{ borderRadius: 12, padding: '0 8px' }}>{raw}</Tag>;
}

function PromotedTag() {
  return (
    <Tag color="green" style={{ borderRadius: 12, padding: '0 8px' }}>
      Promoted
    </Tag>
  );
}

// Helper: group items strictly by item.categoryId, resolving category name from categories
function groupByCategory(items = [], categoryMap = new Map()) {
  const map = new Map();
  for (const it of items) {
    const catId = normalizeId(it.categoryId);
    const cat = catId ? categoryMap.get(catId) : null;
    const label = cat?.name || (catId ? 'Unknown Category' : 'Uncategorized');
    const groupKey = catId || '__uncategorized__';

    if (!map.has(groupKey)) {
      const order = cat?.displayOrder ?? cat?.display_order ?? cat?.order ?? cat?.sortOrder ?? null;
      map.set(groupKey, {
        categoryId: catId,
        categoryName: label,
        displayOrder: order == null ? (catId ? 100000 : Number.POSITIVE_INFINITY) : Number(order),
        items: []
      });
    }
    map.get(groupKey).items.push(it);
  }
  return map;
}

export default function MenuPage() {
  const { rid } = useParams();

  // fetch ALL items (no pagination UI) and categories
  const { data, isLoading, isError, error, refetch, isFetching } = useMenuItems(rid);
  const { data: categories = [], isLoading: isCategoriesLoading } = useCategories(rid);
  const { mutateAsync: saveItem, isPending: saving } = useUpdateMenuItem(rid);

  const [editing, setEditing] = useState(null);
  const [activeCategory, setActiveCategory] = useState(null);
  const [showGoTop, setShowGoTop] = useState(false);

  const items = data?.items ?? [];

  const categoryMap = useMemo(() => {
    const map = new Map();
    (categories || []).forEach((cat) => {
      const id = normalizeId(cat._id || cat.id);
      if (id) {
        map.set(id, cat);
      }
    });
    return map;
  }, [categories]);

  // Sort by displayOrder then by name (like POS)
  const sorted = useMemo(() => {
    const list = items || [];
    return [...list].sort((a, b) => {
      const ao = a.displayOrder ?? 100000;
      const bo = b.displayOrder ?? 100000;
      if (ao !== bo) return ao - bo;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [items]);

  // Build Collapse panels from category groups (grouped strictly by item.categoryId)
  const collapseItems = useMemo(() => {
    const groups = groupByCategory(sorted, categoryMap);
    const panels = [];
    for (const [key, group] of groups.entries()) {
      panels.push({
        key,
        displayOrder: group.displayOrder,
        categoryName: group.categoryName,
        label: (
          <div className='menu-cat-header' id={`cat-${key}`} style={{ scrollMarginTop: 120 }}>
            <span className='menu-cat-title'>{group.categoryName}</span>
          </div>
        ),
        children: (
          <Space direction='vertical' size={16} style={{ width: '100%' }}>
            {group.items.map((item) => {
              const thumb = getPrimaryMenuUrl(item.images);
              const imgs = Array.isArray(item.images) ? item.images : [];
              const menuImgsCount = imgs.filter(i => (i?.type === 'menu' || !i?.type) && i?.url).length;
              const promoImgsCount = imgs.filter(i => i?.type === 'promo' && i?.url).length;
              const videosCount = Array.isArray(item.videos) ? item.videos.filter(v => v && (typeof v === 'string' || v.url)).length : 0;
              const isFeatured = Boolean(
                item.isRestaurantPromoted ||
                item.isRestaurantRecomended ||
                item.isRestaurantRecommended ||
                item.isRecomended ||
                (item.featured && (item.featured.status === 'active' || item.featured.status === 'scheduled'))
              );
              const rank = item.smartDineRank ?? item.rank ?? null;
              const comboCount = Array.isArray(item.comboItems) ? item.comboItems.length : 0;
              const hasCombo = comboCount > 0;

              return (
                <Card key={item._id} bodyStyle={{ padding: 16 }} style={{ borderRadius: 10 }}>
                  <Row gutter={16} align='middle'>
                    <Col xs={24} md={18}>
                      <Space size='small' style={{ marginBottom: 6, flexWrap: 'wrap' }}>
                        {(item.tags || []).map((t, i) => <TagPill key={i} text={t} />)}
                        {isFeatured && (
                          <PromotedTag />
                        )}
                      </Space>

                      <Title level={4} style={{ margin: 0 }}>
                        {item.name || 'Untitled item'}
                      </Title>

                      {item.description
                        ? (
                          <Paragraph
                            type='secondary'
                            style={{ marginTop: 6 }}
                            ellipsis={{ rows: 2, expandable: true, symbol: 'more' }}
                          >
                            {item.description}
                          </Paragraph>
                        )
                        : (
                          <Text type='secondary'>No description provided.</Text>
                        )}
                    </Col>

                    {/* RIGHT: image + Edit on far right */}
                    <Col xs={24} md={6} style={{ display: 'flex' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
                        <div
                          style={{
                            width: 140,
                            height: 100,
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: '#f5f5f5',
                            position: 'relative',
                            marginRight: 4
                          }}
                        >
                          {thumb
                            ? (
                              <img
                                src={thumb}
                                alt={item.name || 'menu image'}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            )
                            : (
                              <div
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  display: 'grid',
                                  placeItems: 'center',
                                  color: '#999'
                                }}
                              >
                                No image
                              </div>
                            )}
                        </div>

                        <Button
                          size='large'
                          type='primary'
                          icon={<EditOutlined />}
                          onClick={() => setEditing(item)}
                        >
                          Edit
                        </Button>
                      </div>
                    </Col>
                  </Row>

                  {/* Card Footer: Media counts & metadata */}
                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 10,
                      borderTop: '1px solid #f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      flexWrap: 'wrap',
                      gap: 8
                    }}
                  >
                    <Space size={6} wrap>
                      <Tag
                        icon={<PictureOutlined />}
                        color={menuImgsCount > 0 ? 'blue' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        Menu Img: {menuImgsCount}
                      </Tag>
                      <Tag
                        icon={<PictureOutlined />}
                        color={promoImgsCount > 0 ? 'purple' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        Promo Img: {promoImgsCount}
                      </Tag>
                      <Tag
                        icon={<VideoCameraOutlined />}
                        color={videosCount > 0 ? 'cyan' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        Videos: {videosCount}
                      </Tag>
                      <Tag
                        icon={isFeatured ? <StarFilled /> : <StarOutlined />}
                        color={isFeatured ? 'gold' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        {isFeatured ? 'Featured' : 'Not Featured'}
                      </Tag>
                      <Tag
                        icon={<StarFilled style={{ color: item.rating != null ? '#faad14' : undefined }} />}
                        color={item.rating != null ? 'orange' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        Rating: {item.rating != null ? Number(item.rating).toFixed(1) : 'None'}
                      </Tag>
                      <Tag
                        icon={<TrophyOutlined />}
                        color={rank != null ? 'geekblue' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        SmartDine Rank: {rank != null ? `#${rank}` : 'None'}
                      </Tag>
                      <Tag
                        icon={<AppstoreOutlined />}
                        color={hasCombo ? 'green' : 'default'}
                        style={{ borderRadius: 12, fontSize: 12, padding: '1px 8px' }}
                      >
                        {hasCombo ? `Combos: Yes (${comboCount})` : 'Combos: No'}
                      </Tag>
                    </Space>
                  </div>
                </Card>
              );
            })}
          </Space>
        )
      });
    }
    // Sort panels by category displayOrder then category name
    panels.sort((a, b) => {
      const orderA = a.displayOrder ?? 100000;
      const orderB = b.displayOrder ?? 100000;
      if (orderA !== orderB) return orderA - orderB;
      return String(a.categoryName || '').localeCompare(String(b.categoryName || ''));
    });
    return panels;
  }, [sorted, categoryMap]);

  const selectOptions = useMemo(() => {
    return collapseItems.map(p => ({ label: p.categoryName, value: p.key }));
  }, [collapseItems]);

  // Scroll observation
  useEffect(() => {
    if (!collapseItems.length) return;

    let ticking = false;
    const handleScroll = (e) => {
      // Ignore scroll events originating from the Select dropdown itself
      if (e && e.target && e.target.className && typeof e.target.className === 'string' && e.target.className.includes('rc-virtual-list')) {
        return;
      }

      if (!ticking) {
        window.requestAnimationFrame(() => {
          let current = null;
          for (const p of collapseItems) {
            const el = document.getElementById(`cat-${p.key}`);
            if (el) {
              const rect = el.getBoundingClientRect();
              if (rect.top <= 200) {
                current = p.key;
              }
            }
          }
          if (!current && collapseItems.length > 0) current = collapseItems[0].key;

          setActiveCategory(prev => current && prev !== current ? current : prev);

          // Check scroll position to toggle 'Go to Top' button
          const currentScroll = window.scrollY || document.documentElement.scrollTop;
          setShowGoTop(currentScroll > 200);

          ticking = false;
        });
        ticking = true;
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [collapseItems]);

  const handleCategorySelect = (key) => {
    setActiveCategory(key);
    const el = document.getElementById(`cat-${key}`);
    if (el) {
      // Find the scrollable ancestor
      let parent = el.parentElement;
      while (parent && parent !== document.documentElement && parent !== document.body) {
        const style = window.getComputedStyle(parent);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
          break;
        }
        parent = parent.parentElement;
      }

      const scrollParent = (parent && parent !== document.documentElement && parent !== document.body) ? parent : window;
      const stickyOffset = 140; // offset to avoid header hiding under both sticky bars

      if (scrollParent === window) {
        const y = el.getBoundingClientRect().top + window.scrollY - stickyOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
      } else {
        const y = el.getBoundingClientRect().top + scrollParent.scrollTop - scrollParent.getBoundingClientRect().top - stickyOffset;
        scrollParent.scrollTo({ top: y, behavior: 'smooth' });
      }
    }
  };

  return (
    <div style={{ paddingRight: 8 }}>
      {/* Sticky Category Header */}
      {!isLoading && !isCategoriesLoading && !isError && items.length > 0 && (
        <div style={{
          position: 'sticky',
          top: 57,
          zIndex: 9,
          background: '#fafafa',
          padding: '12px 16px',
          borderRadius: 8,
          border: '1px solid #d9d9d9',
          marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Text strong style={{ margin: 0 }}>Jump to Category:</Text>
            <Select
              style={{ width: 300 }}
              value={activeCategory}
              onChange={handleCategorySelect}
              options={selectOptions}
              placeholder="Select a category"
              showSearch
              optionFilterProp="label"
            />
          </div>

          {showGoTop && (
            <Button
              type="default"
              icon={<ArrowUpOutlined />}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Go to Top
            </Button>
          )}
        </div>
      )}

      {/* Loading */}
      {(isLoading || isCategoriesLoading) && (
        <div style={{ padding: 12 }}>
          <Skeleton active paragraph={{ rows: 2 }} />
          <Skeleton active paragraph={{ rows: 2 }} />
          <Skeleton active paragraph={{ rows: 2 }} />
        </div>
      )}

      {/* Error */}
      {!isLoading && !isCategoriesLoading && isError && (
        <div style={{ padding: 16 }}>
          <Title level={4}>Failed to load menu</Title>
          <Text type='danger'>{error?.message || 'Unknown error'}</Text>
          <div style={{ marginTop: 12 }}>
            <Button onClick={() => refetch()} loading={isFetching}>Retry</Button>
          </div>
        </div>
      )}

      {/* Content */}
      {!isLoading && !isCategoriesLoading && !isError && (
        <>
          {items.length === 0
            ? <Empty description='No menu items yet' />
            : (
              <Collapse
                accordion={false}
                bordered={false}
                items={collapseItems}
                expandIconPosition='start'
                defaultActiveKey={collapseItems.map(i => i.key)}
                style={{ background: 'transparent' }}
              />
            )
          }

          <MenuItemEditModal
            open={!!editing}
            item={{
              ...editing,
              category: categoryMap.get(normalizeId(editing?.categoryId))?.name || editing?.category || '',
              restaurantId: rid
            }}
            categoryItems={items.filter(i => normalizeId(i.categoryId) === normalizeId(editing?.categoryId))}
            saving={saving}
            onCancel={() => setEditing(null)}
            onItemUpdated={(updatedItem) => {
              setEditing(prev => (prev ? { ...prev, ...updatedItem } : null));
              refetch();
            }}
            onSave={async (payload) => {
              try {
                await saveItem({ itemId: editing._id, data: payload });
                message.success('Menu item updated');
                setEditing(null);
                refetch(); // refresh full list
              } catch (e) {
                message.error(e?.response?.data?.message || e.message || 'Failed to update');
              }
            }}
            supportsMultipart={false}
          />
        </>
      )}
    </div>
  );
}
