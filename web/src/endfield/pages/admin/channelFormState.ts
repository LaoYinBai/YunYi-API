export interface ChannelFormState {
  id: number | null
  name: string
  type: number
  key: string
  models: string
  group: string
  baseUrl: string
  priority: string
  weight: string
  modelMapping: string
}

export const DEFAULT_CHANNEL_FORM: ChannelFormState = {
  id: null,
  name: '',
  type: 1,
  key: '',
  models: 'gpt-4o,gpt-4o-mini',
  group: 'default',
  baseUrl: '',
  priority: '0',
  weight: '0',
  modelMapping: '',
}
