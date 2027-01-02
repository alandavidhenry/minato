'use client'

import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { AI_MODELS, findAiModel, LOCAL_MODEL } from '@/lib/ai-models'

const LOCAL_NAME = 'Local model (Ollama)'

export function modelName(id: string): string {
  return id === LOCAL_MODEL ? LOCAL_NAME : (findAiModel(id)?.name ?? id)
}

export function ModelSelect({
  id,
  label,
  value,
  available,
  disabled,
  onChange
}: {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly available: readonly string[]
  readonly disabled: boolean
  readonly onChange: (model: string) => void
}) {
  const options = [
    ...(available.includes(LOCAL_MODEL) ? [LOCAL_MODEL] : []),
    ...AI_MODELS.map((model) => model.id)
  ]
  return (
    <div className='space-y-1.5'>
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {/* Any model can be chosen to see its cost, but not all can run */}
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {modelName(option)}
              {!available.includes(option) && ' (not set up)'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
