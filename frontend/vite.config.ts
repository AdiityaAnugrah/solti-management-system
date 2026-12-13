import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], define:{__SOLTI_DEMO__:JSON.stringify(process.env.SOLTI_DEMO==='1')}, server: { proxy: { '/api': process.env.SOLTI_API_URL || 'http://127.0.0.1:4311' } }, build: { chunkSizeWarningLimit: 350, sourcemap:false } });
