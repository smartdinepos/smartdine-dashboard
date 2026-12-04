import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Tag,
  Button,
  Space,
  Typography,
  Popconfirm,
  Avatar,
  message
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { useRestaurants, useDeleteRestaurant } from '../hooks/useRestaurants';
import RestaurantFormModal from './RestaurantFormModal';

const { Title, Text } = Typography;

export default function Home() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch, isFetching } = useRestaurants();
  const deleteMutation = useDeleteRestaurant();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRestaurant, setEditingRestaurant] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const openCreateModal = () => {
    setEditingRestaurant(null);
    setModalOpen(true);
  };

  const openEditModal = (restaurant) => {
    setEditingRestaurant(restaurant);
    setModalOpen(true);
  };

  const handleDelete = async (rid) => {
    setDeletingId(rid);
    try {
      await deleteMutation.mutateAsync(rid);
      message.success('Restaurant deleted successfully');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to delete restaurant';
      message.error(errMsg);
    } finally {
      setDeletingId(null);
    }
  };

  const cellProps = () => ({ style: { padding: '14px 20px' } });

  const columns = [
    {
      title: 'Restaurant',
      dataIndex: 'name',
      key: 'name',
      onHeaderCell: cellProps,
      onCell: cellProps,
      render: (name, record) => {
        const rid = record._id || record.id;
        const city = record.location?.address?.city;
        const state = record.location?.address?.state;
        const locationText = [city, state].filter(Boolean).join(', ');
        return (
          <div style={{ minWidth: 0 }}>
            <Space size={8} align='center'>
              {record.logoUrl && <Avatar src={record.logoUrl} size='small' />}
              <Button
                type='link'
                style={{ padding: 0, height: 'auto', fontSize: 16, fontWeight: 600 }}
                onClick={() =>
                  navigate(`/restaurants/${rid}/menu`, {
                    state: { restaurant: record }
                  })}
              >
                {name || 'Untitled Restaurant'}
              </Button>
            </Space>
            <div style={{ marginTop: 2, fontSize: 12 }}>
              <Space size={6} wrap>
                <Text code style={{ fontSize: 11 }}>{rid || 'N/A'}</Text>
                {locationText && <Text type='secondary'>• {locationText}</Text>}
              </Space>
            </div>
            {record.description && (
              <Text
                type='secondary'
                ellipsis={{ tooltip: record.description }}
                style={{ display: 'block', fontSize: 12, maxWidth: 360, marginTop: 2 }}
              >
                {record.description}
              </Text>
            )}
          </div>
        );
      }
    },
    {
      title: 'POS & Commission',
      key: 'posAndCommission',
      onHeaderCell: cellProps,
      onCell: cellProps,
      render: (_, record) => {
        const provider = record.posIntegration?.provider;
        const restID = record.posIntegration?.integrationDetails?.restID;
        const hasRate = record.commissionRate !== undefined && record.commissionRate !== null;

        if (!provider && !restID && !hasRate) {
          return <Text type='secondary'>-</Text>;
        }

        return (
          <div>
            {(provider || restID) && (
              <Space size={4} wrap>
                {provider && <Tag color='blue' style={{ marginInlineEnd: 0 }}>{provider}</Tag>}
                {restID && <Text code style={{ fontSize: 12 }}>{restID}</Text>}
              </Space>
            )}
            {hasRate && (
              <div style={{ fontSize: 12, marginTop: provider || restID ? 4 : 0 }}>
                <Text type='secondary'>Commission: </Text>
                <Text>{record.commissionRate}%</Text>
              </div>
            )}
          </div>
        );
      }
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      onHeaderCell: cellProps,
      onCell: cellProps,
      render: (status) => {
        const normalized = String(status || '').toLowerCase();
        const color =
          normalized === 'active'
            ? 'success'
            : normalized === 'inactive'
              ? 'default'
              : 'warning';
        return <Tag color={color}>{status || 'unknown'}</Tag>;
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      onHeaderCell: cellProps,
      onCell: cellProps,
      render: (_, record) => {
        const rid = record._id || record.id;
        return (
          <Space size='small'>
            <Button
              size='small'
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            >
              Edit
            </Button>
            <Popconfirm
              title='Delete restaurant?'
              description='This action permanently deletes the restaurant.'
              okText='Delete'
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(rid)}
            >
              <Button
                size='small'
                danger
                icon={<DeleteOutlined />}
                loading={deletingId === rid}
              >
                Delete
              </Button>
            </Popconfirm>
          </Space>
        );
      }
    }
  ];

  if (isError) {
    return (
      <div style={{ padding: 24 }}>
        <Space direction='vertical'>
          <Title level={4}>Failed to load restaurants</Title>
          <Text type='danger'>{error?.message}</Text>
          <Button onClick={refetch}>Retry</Button>
        </Space>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <div style={{ width: 'fit-content', maxWidth: '100%', margin: '0 auto' }}>
        <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
          <Title level={3} style={{ margin: 0 }}>Restaurants</Title>
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={refetch}
              loading={isFetching}
            >
              Refresh
            </Button>
            <Button
              type='primary'
              icon={<PlusOutlined />}
              onClick={openCreateModal}
            >
              Add Restaurant
            </Button>
          </Space>
        </Space>

        <Table
          rowKey={(record) => record._id || record.id}
          columns={columns}
          dataSource={data || []}
          loading={isLoading}
          bordered
          pagination={{ pageSize: 10, showSizeChanger: false }}
        />
      </div>

      <RestaurantFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        restaurant={editingRestaurant}
      />
    </div>
  );
}
