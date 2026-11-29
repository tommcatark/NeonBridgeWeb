import { useEffect, useRef } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { monaco } from './monacoSetup'
import { useTheme } from '@/hooks/useTheme'

interface SqlEditorProps {
  value: string
  onChange: (value: string) => void
  onRun: () => void
  onSave: () => void
}

export function SqlEditor({ value, onChange, onRun, onSave }: SqlEditorProps) {
  const { resolvedTheme } = useTheme()
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const actionsRef = useRef({ onRun, onSave })
  actionsRef.current = { onRun, onSave }

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => actionsRef.current.onRun())
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => actionsRef.current.onSave())
    editor.focus()
  }

  useEffect(() => {
    return () => {
      editorRef.current = null
    }
  }, [])

  return (
    <Editor
      language="sql"
      value={value}
      theme={resolvedTheme === 'dark' ? 'nb-dark' : 'nb-light'}
      onMount={handleMount}
      onChange={(next) => onChange(next ?? '')}
      options={{
        fontSize: 12.5,
        fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
        lineHeight: 20,
        minimap: { enabled: false },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        tabSize: 2,
        padding: { top: 10, bottom: 10 },
        renderLineHighlight: 'line',
        smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on',
        fixedOverflowWidgets: true,
        suggest: { showKeywords: true },
        quickSuggestions: { other: true, comments: false, strings: false },
      }}
    />
  )
}
