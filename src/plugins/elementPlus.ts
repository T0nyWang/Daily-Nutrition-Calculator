import type { App } from 'vue'
import {
  ElAlert,
  ElButton,
  ElConfigProvider,
  ElDatePicker,
  ElDescriptions,
  ElDialog,
  ElForm,
  ElInput,
  ElInputNumber,
  ElProgress,
  ElRadio,
  ElSegmented,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTag,
} from 'element-plus'

import 'element-plus/es/components/alert/style/css.mjs'
import 'element-plus/es/components/button/style/css.mjs'
import 'element-plus/es/components/config-provider/style/css.mjs'
import 'element-plus/es/components/date-picker/style/css.mjs'
import 'element-plus/es/components/descriptions/style/css.mjs'
import 'element-plus/es/components/descriptions-item/style/css.mjs'
import 'element-plus/es/components/dialog/style/css.mjs'
import 'element-plus/es/components/form/style/css.mjs'
import 'element-plus/es/components/form-item/style/css.mjs'
import 'element-plus/es/components/input/style/css.mjs'
import 'element-plus/es/components/input-number/style/css.mjs'
import 'element-plus/es/components/message/style/css.mjs'
import 'element-plus/es/components/option/style/css.mjs'
import 'element-plus/es/components/progress/style/css.mjs'
import 'element-plus/es/components/radio/style/css.mjs'
import 'element-plus/es/components/radio-button/style/css.mjs'
import 'element-plus/es/components/radio-group/style/css.mjs'
import 'element-plus/es/components/segmented/style/css.mjs'
import 'element-plus/es/components/select/style/css.mjs'
import 'element-plus/es/components/skeleton/style/css.mjs'
import 'element-plus/es/components/table/style/css.mjs'
import 'element-plus/es/components/table-column/style/css.mjs'
import 'element-plus/es/components/tag/style/css.mjs'

const ELEMENT_PLUS_PLUGINS = [
  ElAlert,
  ElButton,
  ElConfigProvider,
  ElDatePicker,
  ElDescriptions,
  ElDialog,
  ElForm,
  ElInput,
  ElInputNumber,
  ElProgress,
  ElRadio,
  ElSegmented,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTag,
] as const

export function registerElementPlus(app: App) {
  for (const plugin of ELEMENT_PLUS_PLUGINS) {
    app.use(plugin)
  }
}
