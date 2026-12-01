import { Menu, Avatar, Typography, Divider, Button, Tooltip } from 'antd';
import {
  AppstoreOutlined,
  RiseOutlined,
  ShoppingCartOutlined,
  TableOutlined,
  DollarOutlined,
  SettingOutlined,
  QuestionCircleOutlined,
  MenuFoldOutlined,
  GroupOutlined,
  TagsOutlined,
  SyncOutlined,
  FileTextOutlined,
  LinkOutlined
} from '@ant-design/icons';
import { useLocation, Link } from 'react-router-dom';

const { Text } = Typography;

export default function SidebarNav({
  rid,
  collapsed,
  onToggle,
  navState,
  restaurant
}) {
  const location = useLocation();
  const { pathname } = location;

  const name = restaurant?.name ?? 'Restaurant';
  const logoUrl = restaurant?.logoUrl;
  const base = `/restaurants/${rid}`;

  const draftChildren = [
    { key: `${base}/menu-sync`, icon: <SyncOutlined />, label: <Link to={`${base}/menu-sync`} state={navState}>Menu Sync</Link> },
    { key: `${base}/menu-item-drafts`, icon: <FileTextOutlined />, label: <Link to={`${base}/menu-item-drafts`} state={navState}>Menu Item Drafts</Link> },
    { key: `${base}/category-pairings`, icon: <LinkOutlined />, label: <Link to={`${base}/category-pairings`} state={navState}>Category Pairings</Link> }
  ];

  const items = [
    { key: `${base}/menu`, icon: <AppstoreOutlined />, label: <Link to={`${base}/menu`} state={navState}>Menu</Link> },
    { key: 'draft', icon: <FileTextOutlined />, label: 'Draft', children: draftChildren },
    { key: `${base}/category-groups`, icon: <GroupOutlined />, label: <Link to={`${base}/category-groups`} state={navState}>Category Groups</Link> },
    { key: `${base}/categories`, icon: <TagsOutlined />, label: <Link to={`${base}/categories`} state={navState}>Categories</Link> },
    { key: `${base}/upsell`, icon: <RiseOutlined />, label: <Link to={`${base}/upsell`} state={navState}>Combos</Link> },
    { key: `${base}/orders`, icon: <ShoppingCartOutlined />, label: <Link to={`${base}/orders`} state={navState}>Orders</Link> },
    { key: `${base}/tables`, icon: <TableOutlined />, label: <Link to={`${base}/tables`} state={navState}>Tables</Link> },
    { key: `${base}/billing`, icon: <DollarOutlined />, label: <Link to={`${base}/billing`} state={navState}>Billing</Link> },
    { key: `${base}/settings`, icon: <SettingOutlined />, label: <Link to={`${base}/settings`} state={navState}>Settings</Link> },
    { key: `${base}/help`, icon: <QuestionCircleOutlined />, label: <Link to={`${base}/help`} state={navState}>Help</Link> }
  ];

  const allKeys = items.flatMap(i => (i.children ? i.children.map(c => c.key) : [i.key]));
  const selected =
    allKeys.find(k => pathname === k || pathname.startsWith(`${k}/`)) ?? `${base}/menu`;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div
        style={{
          padding: collapsed ? '12px 0' : 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          gap: 10,
          cursor: collapsed ? 'pointer' : 'default' // 👈 make header clickable when collapsed
        }}
        onClick={collapsed ? onToggle : undefined} // 👈 click logo to expand
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar src={logoUrl} shape='square' size={36}>
            {(name?.[0] || 'R').toUpperCase()}
          </Avatar>
          {!collapsed && (
            <Text strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {name}
            </Text>
          )}
        </div>

        {/* Only show the collapse button when expanded */}
        {!collapsed && (
          <Tooltip title='Collapse'>
            <Button type='text' size='small' icon={<MenuFoldOutlined />} onClick={onToggle} />
          </Tooltip>
        )}

      </div>

      <Divider style={{ margin: '8px 0' }} />

      <Menu
        mode='inline'
        selectedKeys={[selected]}
        openKeys={collapsed ? undefined : ['draft']}
        expandIcon={() => null}
        items={items}
        style={{ borderRight: 0, flex: 1 }}
        inlineCollapsed={collapsed}
      />
    </div>
  );
}
