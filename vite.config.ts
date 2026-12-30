import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/Daily-Nutrition-Calculator/',
  plugins: [vue()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'echarts', test: /node_modules[\\/](echarts|zrender)[\\/]/ },
            { name: 'firebase', test: /node_modules[\\/](firebase|@firebase)[\\/]/ },
            { name: 'element-plus', test: /node_modules[\\/](element-plus|@element-plus|dayjs)[\\/]/ },
            { name: 'vue-vendor', test: /node_modules[\\/](vue|@vue|pinia|vue-router)[\\/]/ },
          ],
        },
      },
    },
  },
})
