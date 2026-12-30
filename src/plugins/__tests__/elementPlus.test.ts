import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'

import { registerElementPlus } from '../elementPlus'

const REQUIRED_COMPONENT_NAMES = [
  'ElAlert',
  'ElButton',
  'ElConfigProvider',
  'ElDatePicker',
  'ElDescriptions',
  'ElDescriptionsItem',
  'ElDialog',
  'ElForm',
  'ElFormItem',
  'ElInput',
  'ElInputNumber',
  'ElOption',
  'ElProgress',
  'ElRadioButton',
  'ElRadioGroup',
  'ElSegmented',
  'ElSelect',
  'ElSkeleton',
  'ElTable',
  'ElTableColumn',
  'ElTag',
]

describe('registerElementPlus', () => {
  it('registers all used Element Plus components including sub-components', () => {
    const app = createApp({})
    registerElementPlus(app)

    for (const name of REQUIRED_COMPONENT_NAMES) {
      expect(app.component(name), `${name} should be registered`).toBeDefined()
    }
  })
})
