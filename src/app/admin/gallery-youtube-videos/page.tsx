import AdminPageShell from '@/components/admin/AdminPageShell';
import GalleryYoutubeVideosClient from './GalleryYoutubeVideosClient';

export default function GalleryYoutubeVideosPage() {
  return (
    <AdminPageShell maxWidth="5xl">
      <GalleryYoutubeVideosClient />
    </AdminPageShell>
  );
}
