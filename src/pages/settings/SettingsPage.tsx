import { useEffect } from 'react'
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Spin,
  Switch,
  Tooltip,
} from 'antd'
import {
  CircleAlert,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  ServerCog,
  SlidersHorizontal,
} from 'lucide-react'
import dayjs from 'dayjs'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { useSettings, useSettingsMutations } from '@/hooks/useSettings'
import { useTheme } from '@/hooks/useTheme'
import { apiConfig } from '@/services/api/client'
import type { SystemSettingsDraft } from '@/types/settings'

const defaultValues: SystemSettingsDraft = {
  workspaceName: '默认工作空间 dev',
  defaultBatchSize: 5000,
  statementTimeoutSeconds: 10,
  logRetentionDays: 0,
}

export default function SettingsPage() {
  const { message, modal } = AntdApp.useApp()
  const [form] = Form.useForm<SystemSettingsDraft>()
  const { data, isLoading, isFetching, error, refetch } = useSettings()
  const { save } = useSettingsMutations()
  const { resolvedTheme, toggleTheme } = useTheme()

  useEffect(() => {
    if (data) form.setFieldsValue(data)
  }, [data, form])

  const handleSave = (values: SystemSettingsDraft) => {
    const submit = async () => {
      try {
        await save.mutateAsync(values)
        message.success('系统设置已保存')
      } catch (error) {
        message.error(error instanceof Error ? error.message : '系统设置保存失败')
        throw error
      }
    }
    if (values.logRetentionDays > 0 && values.logRetentionDays !== data?.logRetentionDays) {
      modal.confirm({
        title: '确认修改日志保留周期？',
        content: '保存后，定期清理会删除超过 ' + values.logRetentionDays + ' 天的执行日志。',
        okText: '确认保存',
        cancelText: '返回',
        onOk: submit,
      })
    } else {
      void submit().catch(() => undefined)
    }
  }

  const restoreDefaults = () => {
    form.setFieldsValue(defaultValues)
    message.info('已填入推荐默认值，保存后生效')
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="系统设置"
        description="配置工作空间、迁移批大小、查询超时和日志保留"
        actions={
          <Tooltip title="重新读取设置">
            <Button
              icon={<RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />}
              onClick={() => void refetch()}
              aria-label="重新读取设置"
            />
          </Tooltip>
        }
      />

      {error ? (
        <EmptyState
          icon={CircleAlert}
          title="设置加载失败"
          description={error.message}
          action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
        />
      ) : isLoading ? (
        <div className="panel flex min-h-[360px] items-center justify-center">
          <Spin tip="正在读取系统设置">
            <div className="h-24 w-56" />
          </Spin>
        </div>
      ) : (
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={handleSave}
          className="grid min-h-0 flex-1 items-start gap-3 [&_.ant-form-item]:!mb-2 lg:grid-cols-[minmax(0,1fr)_320px]"
        >
          <div className="flex min-w-0 flex-col gap-3">
            <section className="panel overflow-hidden">
              <div className="panel-header">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={14} className="text-accent" />
                  <span className="panel-title">工作空间设置</span>
                </div>
              </div>
              <div className="grid gap-x-4 gap-y-1 p-4 sm:grid-cols-2">
                <Form.Item
                  name="workspaceName"
                  label="工作空间名称"
                  rules={[
                    { required: true, message: '请输入工作空间名称' },
                    { max: 40, message: '工作空间名称不能超过 40 个字符' },
                  ]}
                >
                  <Input placeholder="例如：默认工作空间 dev" maxLength={40} />
                </Form.Item>

                <Form.Item
                  name="defaultBatchSize"
                  label="默认批量大小"
                  rules={[{ required: true, message: '请选择批量大小' }]}
                >
                  <Select
                    options={[1000, 2000, 5000, 10000, 20000].map((value) => ({
                      value,
                      label: `${value.toLocaleString('zh-CN')} 行/批`,
                    }))}
                  />
                </Form.Item>

                <Form.Item
                  name="statementTimeoutSeconds"
                  label="数据查询超时"
                  rules={[{ required: true, message: '请输入语句超时时间' }]}
                  extra="5 ~ 600 秒，用于数据查询页的 SQL"
                >
                  <InputNumber min={5} max={600} precision={0} className="w-full" suffix="秒" />
                </Form.Item>

                <Form.Item
                  name="logRetentionDays"
                  label="日志保留周期"
                  extra="默认长期保留。启用周期后，后端定期清理到期日志。"
                  rules={[{ required: true, message: '请选择日志保留周期' }]}
                >
                  <Select
                    options={[0, 7, 14, 30, 90].map((value) => ({
                      value,
                      label: value === 0 ? '长期保留' : `${value} 天`,
                    }))}
                  />
                </Form.Item>
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xs text-ink-3">
                {data?.updatedAt
                  ? `上次保存：${dayjs(data.updatedAt).format('YYYY-MM-DD HH:mm')}`
                  : '尚未保存'}
              </span>
              <div className="flex items-center gap-2">
                <Button icon={<RotateCcw size={13} />} onClick={restoreDefaults}>
                  恢复默认值
                </Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<Save size={13} />}
                  loading={save.isPending}
                >
                  保存设置
                </Button>
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <section className="panel overflow-hidden">
              <div className="panel-header">
                <div className="flex items-center gap-2">
                  <ServerCog size={14} className="text-accent" />
                  <span className="panel-title">运行环境</span>
                </div>
              </div>
              <div className="divide-y divide-line">
                {[
                  ['API 地址', apiConfig.baseUrl],
                  ['默认 API 请求超时', `${apiConfig.timeout / 1000} 秒`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-2xs text-ink-3">{label}</span>
                    <span className="mono min-w-0 truncate text-2xs text-ink-2" title={value}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel overflow-hidden">
              <div className="panel-header">
                <div className="flex items-center gap-2">
                  <Moon size={14} className="text-accent" />
                  <span className="panel-title">外观</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="text-xs font-medium text-ink">暗色主题</div>
                  <p className="mt-0.5 text-2xs text-ink-3">即时生效，随右上角主题按钮同步</p>
                </div>
                <Switch
                  size="small"
                  checked={resolvedTheme === 'dark'}
                  onChange={() => toggleTheme()}
                  aria-label="切换暗色主题"
                />
              </div>
            </section>

          </div>
        </Form>
      )}
    </div>
  )
}
