import { useEffect, useState } from 'react'
import { Alert, Button, Form, Input, InputNumber, Modal, Radio, Select } from 'antd'
import { PlugZap } from 'lucide-react'
import type { ConnectionDraft, ConnectionTestResult, DatabaseConnection } from '@/types/connection'
import { testConnection, testConnectionDraft } from '@/services/api/connectionApi'
import { sslModeLabels } from './connectionMeta'

interface ConnectionFormModalProps {
  open: boolean
  connection?: DatabaseConnection
  submitting: boolean
  onCancel: () => void
  onSubmit: (draft: ConnectionDraft) => void
}

interface FormValues extends ConnectionDraft {}

export function ConnectionFormModal({
  open,
  connection,
  submitting,
  onCancel,
  onSubmit,
}: ConnectionFormModalProps) {
  const [form] = Form.useForm<FormValues>()
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null)
  const isEdit = Boolean(connection)

  useEffect(() => {
    if (!open) return
    setTestResult(null)
    form.setFieldsValue({
      name: connection?.name ?? '',
      role: connection?.role ?? 'source',
      host: connection?.host ?? '',
      port: connection?.port ?? 5432,
      database: connection?.database ?? '',
      username: connection?.username ?? '',
      password: '',
      sslMode: connection?.sslMode ?? 'require',
      description: connection?.description ?? '',
    })
  }, [open, connection, form])

  const pasteNeonUrl = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const raw = event.clipboardData.getData('text').trim()
    if (!/^postgres(?:ql)?:/i.test(raw)) return
    event.preventDefault()
    setTestResult(null)
    try {
      const url = new URL(raw)
      const sslMode = url.searchParams.get('sslmode') ?? 'require'
      const database = decodeURIComponent(url.pathname.slice(1))
      const username = decodeURIComponent(url.username)
      const password = decodeURIComponent(url.password)
      if (!/^[a-z0-9.-]+\.neon\.tech$/i.test(url.hostname) || !username || !database ||
          !password || url.hash || !/^\/[^/]+$/.test(url.pathname) || url.port === '0' ||
          (sslMode !== 'require' && sslMode !== 'verify-full' && sslMode !== 'verify-ca') ||
          Array.from(url.searchParams.keys()).some(key => !['sslmode', 'channel_binding'].includes(key) ||
            url.searchParams.getAll(key).length !== 1) ||
          (url.searchParams.get('channel_binding') ?? 'require') !== 'require') {
        throw new Error()
      }
      form.setFieldsValue({
        host: url.hostname, port: Number(url.port || 5432), database, username, password, sslMode,
      })
      form.setFields([{ name: 'host', errors: [] }])
    } catch {
      form.setFields([{ name: 'host', errors: ['请粘贴含账号密码的完整 Neon 连接串，仅支持 sslmode 和 channel_binding=require，其他连接请手动填写。'] }])
    }
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    onSubmit({ ...values, password: values.password ?? '' })
  }

  const handleTest = async () => {
    const values = await form.validateFields()
    setTesting(true)
    setTestResult(null)
    try {
      const fields = ['role', 'host', 'port', 'database', 'username', 'sslMode'] as const
      const useSaved = connection && !values.password
      if (useSaved && !fields.every(key => values[key] === connection[key])) {
        form.setFields([{ name: 'password', errors: ['连接参数已更改，请输入密码后测试。'] }])
        return
      }
      const result = useSaved
        ? await testConnection(connection.id)
        : await testConnectionDraft(values)
      setTestResult(result)
    } catch (error) {
      setTestResult({ success: false, latencyMs: 0,        message: error instanceof Error ? error.message : '连接测试失败' })
    } finally {
      setTesting(false)
    }
  }

  return (
    <Modal
      title={isEdit ? '编辑连接' : '新建连接'}
      open={open}
      onCancel={onCancel}
      width={620}
      style={{ top: 28 }}
      styles={{ body: { maxHeight: 'calc(100vh - 190px)', overflowY: 'auto' } }}
      destroyOnHidden
      footer={[
        <Button key="test" icon={<PlugZap size={13} />} loading={testing} onClick={handleTest}>
          测试连接
        </Button>,
        <Button key="cancel" onClick={onCancel}>
          取消
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleSubmit}>
          {isEdit ? '保存修改' : '创建连接'}
        </Button>,
      ]}
    >
      <Form form={form} layout="vertical" requiredMark={false} className="mt-3" onValuesChange={() => setTestResult(null)}>
        <div className="grid grid-cols-2 gap-x-4">
          <Form.Item
            name="name"
            label="连接名称"
            rules={[{ required: true, message: '请输入连接名称' }, { max: 64 }]}
          >
            <Input placeholder="例如 prod-orders-pg" />
          </Form.Item>
          <Form.Item name="role" label="连接角色" rules={[{ required: true }]}>
            <Radio.Group
              options={[
                { label: '源库 · PostgreSQL', value: 'source' },
                { label: '目标库 · Neon', value: 'target' },
              ]}
              optionType="button"
              buttonStyle="solid"
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-[1fr_140px] gap-x-4">
          <Form.Item name="host" label="主机地址" rules={[{ required: true, message: '请输入主机地址' }]}>
            <Input onPaste={pasteNeonUrl} placeholder="主机名，或粘贴完整 Neon 连接串自动填充" className="font-mono" />
          </Form.Item>
          <Form.Item
            name="port"
            label="端口"
            rules={[
              { required: true, message: '请输入端口' },
              { type: 'number', min: 1, max: 65535, message: '端口范围 1-65535' },
            ]}
          >
            <InputNumber className="w-full" min={1} max={65535} />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-x-4">
          <Form.Item
            name="database"
            label="数据库"
            rules={[{ required: true, message: '请输入数据库名' }]}
          >
            <Input placeholder="例如 orders" className="font-mono" />
          </Form.Item>
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input autoComplete="off" placeholder="迁移账号" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-x-4">
          <Form.Item
            name="password"
            label="密码"
            rules={isEdit ? [] : [{ required: true, message: '请输入密码' }]}
            extra={isEdit ? '留空表示不修改密码，密码不会回显明文' : '密码仅通过 API 传输，前端不做持久化'}
          >
            <Input.Password
              autoComplete="new-password"
              placeholder={isEdit ? '留空保持不变' : '输入密码'}
            />
          </Form.Item>
          <Form.Item name="sslMode" label="SSL 模式" rules={[{ required: true }]}>
            <Select
              options={Object.entries(sslModeLabels).map(([value, label]) => ({ value, label }))}
            />
          </Form.Item>
        </div>

        <Form.Item name="description" label="备注">
          <Input.TextArea rows={2} maxLength={200} placeholder="用途、分支或负责人说明（可选）" />
        </Form.Item>
      </Form>

      {testResult && (
        <Alert
          className="mb-1"
          type={testResult.success ? 'success' : 'error'}
          showIcon
          message={
            <span className="flex items-center gap-2 text-xs">
              {testResult.success ? '连接测试通过' : '连接测试失败'}
              {testResult.success && (
                <span className="font-mono text-2xs text-ink-3">{testResult.latencyMs} ms</span>
              )}
            </span>
          }
          description={
            <span className="text-xs">
              {testResult.message}
              {testResult.serverVersion ? ` · ${testResult.serverVersion}` : ''}
            </span>
          }
        />
      )}
    </Modal>
  )
}
