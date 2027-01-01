/** @type {import('next').NextConfig} */
export default {
  serverExternalPackages: ['pg', 'bullmq'],
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'], // sem isso o modo dev não recarrega em http://127.0.0.1
};
