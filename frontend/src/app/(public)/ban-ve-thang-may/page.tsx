import type { Metadata } from 'next';
import DrawingToolPage from '../../../views/DrawingToolPage';

export const metadata: Metadata = {
  title: 'Bản Vẽ Thang Máy Theo Kích Thước | Thang Máy Hải Phát',
  description:
    'Công cụ tính toán thông số và xem trước bản vẽ kỹ thuật mặt bằng, mặt cắt đứng hố thang máy gia đình, thang kính theo kích thước thực tế.',
};

export default function Page() {
  return <DrawingToolPage />;
}
