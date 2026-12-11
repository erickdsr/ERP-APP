export default {
  '/api/**': {
    target: process.env['ERP_API_TARGET'] ?? 'http://127.0.0.1:8080',
    changeOrigin: false,
    pathRewrite: { '^/api(?=/|$)': '' },
  },
};
