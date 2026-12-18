import { Suspense } from 'react';
import CreateOutSideJobWorkInvoiceView from '@/components/Dashboard/Production/CreateOutSideJobWorkInvoiceView';

export default function CreateOutSideJobWorkInvoicePage() {
  return (
    <Suspense fallback={null}>
      <CreateOutSideJobWorkInvoiceView />
    </Suspense>
  );
}
