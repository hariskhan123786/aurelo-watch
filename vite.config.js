import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins:[react()],
  server:{proxy:{'/api':'http://localhost:8787','/frames':'http://localhost:8787','/frames2':'http://localhost:8787'}}
});
