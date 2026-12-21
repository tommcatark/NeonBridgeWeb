import { useEffect, useState } from 'react'
import { Alert, Button, Modal, Radio, Select } from 'antd'
import { ShieldCheck } from 'lucide-react'
import type { MigrationTask } from '@/types/migration'
import type { ValidationMode } from '@/types/validation'
import { StatusBadge } from '@/components/common/StatusBadge'
import {
  validationModeDescriptions,
  validationModeLabels,
  validationModeOptions,
} from './validationMeta'

interface RunValidationModalProps {
  open: boolean
  submitting: boolean
  tasks: MigrationTask[]
  defaultTaskId?: string
  onCancel: () => void
  onSubmit: (taskId: string, mode: ValidationMode) => void
}

const canValidate = (task: MigrationTask) => !task.tables.some(table => table.customSql || table.customWrite)

export function RunValidationModal({
  open,
  submitting,
  tasks,
  defaultTaskId,
  onCancel,
  onSubmit,
}: RunValidationModalProps) {
  const [taskId, setTaskId] = useState<string>()
  const [mode, setMode] = useState<ValidationMode>('row_count')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const eligible = tasks.filter(canValidate)
    setTaskId(eligible.find(task => task.id === defaultTaskId)?.id ?? eligible[0]?.id)
    setMode('row_count')
    setError('')
  }, [open, defaultTaskId, tasks])

  const submit = () => {
    if (!taskId || !tasks.some(task => task.id === taskId && canValidate(task))) {
      setError('请选择需要校验的迁移任务')
      return
    }
    onSubmit(taskId, mode)
  }

  return (
    <Modal
      title="运行数据校验"
      open={open}
      width={600}
      style={{ top: 32 }}
      onCancel={onCancel}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={submitting}>
          取消
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={submit}>
          开始校验
        </Button>,
      ]}
    >
      <div className="space-y-4 pt-1">
        {error && <Alert type="warning" showIcon message={error} />}

        <div>
          <label className="mb-1 block text-xs text-ink-2">迁移任务</label>
          <Select
            value={taskId}
            onChange={setTaskId}
            className="w-full"
            placeholder="选择已完成迁移的任务"
            aria-label="选择校验任务"
            options={tasks.map((task) => ({
              value: task.id,
              label: `${task.name} · ${task.sourceName} → ${task.targetName}${canValidate(task) ? '' : '（含自定义 SQL，暂不支持整表校验）'}`,
              disabled: !canValidate(task),
            }))}
            optionRender={(option) => {
              const task = tasks.find((item) => item.id === option.value)
              return (
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-xs">{option.label}</span>
                  {task && <StatusBadge status={task.status} />}
                </div>
              )
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs text-ink-2">校验方式</label>
          <Radio.Group
            value={mode}
            onChange={(event) => setMode(event.target.value as ValidationMode)}
            className="w-full"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {validationModeOptions.map((option) => (
                <label
                  key={option}
                  className={`cursor-pointer rounded-md border px-3 py-2 transition-colors ${
                    mode === option
                      ? 'border-accent/40 bg-accent-soft'
                      : 'border-line hover:border-line-strong hover:bg-hover'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Radio value={option} />
                    <span className="text-xs font-medium text-ink">
                      {validationModeLabels[option]}
                    </span>
                  </div>
                  <p className="mt-1 pl-[22px] text-2xs leading-4 text-ink-3">
                    {validationModeDescriptions[option]}
                  </p>
                </label>
              ))}
            </div>
          </Radio.Group>
        </div>

        <Alert
          type="info"
          showIcon
          icon={<ShieldCheck size={14} />}
          message="校验只读取任务所选的表"
          description="请在迁移完成后执行。含自定义 SQL 的任务暂不支持整表校验。两端持续写入时，读取快照可能对应不同时间点。"
        />
      </div>
    </Modal>
  )
}
