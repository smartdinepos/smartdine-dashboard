import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Row,
  Col,
  Collapse,
  message
} from 'antd';
import { useCreateRestaurant, useUpdateRestaurant } from '../hooks/useRestaurants';

function compactObject (obj) {
  if (Array.isArray(obj)) {
    const cleaned = obj.filter((v) => v !== undefined && v !== null && v !== '');
    return cleaned.length ? cleaned : undefined;
  }
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'object') {
        const nested = compactObject(v);
        if (nested !== undefined && Object.keys(nested).length > 0) {
          out[k] = nested;
        }
      } else {
        out[k] = v;
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return obj;
}

export default function RestaurantFormModal ({ open, onClose, restaurant }) {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const isEdit = Boolean(restaurant);

  const createMutation = useCreateRestaurant();
  const updateMutation = useUpdateRestaurant();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) return;
    if (restaurant) {
      form.setFieldsValue({
        name: restaurant.name || '',
        description: restaurant.description || '',
        logoUrl: restaurant.logoUrl || '',
        commissionRate: restaurant.commissionRate ?? undefined,
        status: restaurant.status || 'active',
        posIntegration: {
          provider: restaurant.posIntegration?.provider || 'petpooja',
          integrationDetails: {
            restID: restaurant.posIntegration?.integrationDetails?.restID || ''
          }
        },
        location: {
          address: {
            line1: restaurant.location?.address?.line1 || '',
            city: restaurant.location?.address?.city || '',
            state: restaurant.location?.address?.state || '',
            postalCode: restaurant.location?.address?.postalCode || '',
            country: restaurant.location?.address?.country || ''
          }
        },
        legalDetails: {
          registeredName: restaurant.legalDetails?.registeredName || '',
          panNumber: restaurant.legalDetails?.panNumber || '',
          gstNumber: restaurant.legalDetails?.gstNumber || ''
        },
        payoutDetails: {
          bankName: restaurant.payoutDetails?.bankName || '',
          ifscCode: restaurant.payoutDetails?.ifscCode || '',
          accountHolderName: restaurant.payoutDetails?.accountHolderName || '',
          accountNumber: restaurant.payoutDetails?.accountNumber || ''
        },
        contractDetails: {
          contractUrl: restaurant.contractDetails?.contractUrl || '',
          status: restaurant.contractDetails?.status || undefined
        }
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        posIntegration: {
          provider: 'petpooja'
        }
      });
    }
  }, [open, restaurant, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const payload = compactObject(values) || {};

      if (isEdit) {
        const rid = restaurant._id || restaurant.id;
        await updateMutation.mutateAsync({ restaurantId: rid, payload });
        message.success('Restaurant updated successfully');
        onClose();
      } else {
        const created = await createMutation.mutateAsync(payload);
        message.success('Restaurant created successfully');
        onClose();
        const newRid = created?._id || created?.id;
        if (newRid) {
          navigate(`/restaurants/${newRid}/menu-sync`, {
            state: { restaurant: created }
          });
        }
      }
    } catch (err) {
      if (err?.errorFields) return; // Form validation error
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to save restaurant';
      message.error(errMsg);
    }
  };

  const optionalSections = [
    {
      key: 'location',
      label: 'Location & Address (Optional)',
      children: (
        <Row gutter={12}>
          <Col span={24}>
            <Form.Item name={['location', 'address', 'line1']} label='Address Line 1'>
              <Input placeholder='123 Main St' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['location', 'address', 'city']} label='City'>
              <Input placeholder='Bengaluru' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['location', 'address', 'state']} label='State'>
              <Input placeholder='Karnataka' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['location', 'address', 'postalCode']} label='Postal Code'>
              <Input placeholder='560001' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['location', 'address', 'country']} label='Country'>
              <Input placeholder='India' />
            </Form.Item>
          </Col>
        </Row>
      )
    },
    {
      key: 'legal',
      label: 'Legal Details (Optional)',
      children: (
        <Row gutter={12}>
          <Col span={24}>
            <Form.Item name={['legalDetails', 'registeredName']} label='Registered Name'>
              <Input placeholder='Smart Bistro Private Limited' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['legalDetails', 'panNumber']} label='PAN Number'>
              <Input placeholder='ABCDE1234F' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['legalDetails', 'gstNumber']} label='GST Number'>
              <Input placeholder='29ABCDE1234F1Z5' />
            </Form.Item>
          </Col>
        </Row>
      )
    },
    {
      key: 'payout',
      label: 'Payout Details (Optional)',
      children: (
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name={['payoutDetails', 'bankName']} label='Bank Name'>
              <Input placeholder='HDFC Bank' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['payoutDetails', 'ifscCode']} label='IFSC Code'>
              <Input placeholder='HDFC0001234' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['payoutDetails', 'accountHolderName']} label='Account Holder Name'>
              <Input placeholder='Smart Bistro LLC' />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={['payoutDetails', 'accountNumber']} label='Account Number'>
              <Input placeholder='123456789012' />
            </Form.Item>
          </Col>
        </Row>
      )
    },
    {
      key: 'contract',
      label: 'Contract Details (Optional)',
      children: (
        <Row gutter={12}>
          <Col span={16}>
            <Form.Item name={['contractDetails', 'contractUrl']} label='Contract URL'>
              <Input placeholder='https://...' />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name={['contractDetails', 'status']} label='Contract Status'>
              <Select
                allowClear
                placeholder='Select status'
                options={[
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' },
                  { label: 'Pending', value: 'pending' }
                ]}
              />
            </Form.Item>
          </Col>
        </Row>
      )
    }
  ];

  return (
    <Modal
      open={open}
      title={isEdit ? `Edit Restaurant — ${restaurant?.name || ''}` : 'Add Restaurant'}
      okText={isEdit ? 'Save Changes' : 'Create Restaurant'}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={isSubmitting}
      width={680}
      destroyOnClose
    >
      <Form form={form} layout='vertical' style={{ marginTop: 12 }}>
        <Row gutter={12}>
          <Col span={isEdit ? 16 : 24}>
            <Form.Item
              name='name'
              label='Restaurant Name'
              rules={[{ required: true, message: 'Please enter the restaurant name' }]}
            >
              <Input placeholder='The Smart Bistro' />
            </Form.Item>
          </Col>
          {isEdit && (
            <Col span={8}>
              <Form.Item name='status' label='Status'>
                <Select
                  options={[
                    { label: 'Active', value: 'active' },
                    { label: 'Inactive', value: 'inactive' }
                  ]}
                />
              </Form.Item>
            </Col>
          )}
        </Row>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name={['posIntegration', 'provider']}
              label='POS Provider'
              rules={[{ required: !isEdit, message: 'Please select a POS provider' }]}
            >
              <Select
                options={[{ label: 'Petpooja', value: 'petpooja' }]}
                placeholder='Select POS provider'
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name={['posIntegration', 'integrationDetails', 'restID']}
              label='POS Restaurant ID (restID)'
              rules={[{ required: !isEdit, message: 'Please enter the POS restID' }]}
            >
              <Input placeholder='PP_REST_1001' />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={16}>
            <Form.Item name='logoUrl' label='Logo URL'>
              <Input placeholder='https://...' />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name='commissionRate' label='Commission Rate (%)'>
              <InputNumber min={0} max={100} step={0.5} style={{ width: '100%' }} placeholder='5' />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name='description' label='Description'>
          <Input.TextArea rows={2} placeholder='Premium dining experience' />
        </Form.Item>

        <Collapse items={optionalSections} size='small' />
      </Form>
    </Modal>
  );
}
