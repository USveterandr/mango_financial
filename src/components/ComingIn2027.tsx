// Features that are built in part but not ready to sell. Listed so people know
// where Mango is going; none of them can be bought or opened today.
import React from 'react';

const ITEMS = {
  en: {
    title: 'Coming in 2027',
    items: [
      'Family sharing: one budget for the whole household',
      'Invoices and clients for freelancers and small businesses',
      'Business reports, employees and payroll summaries',
      'Round-ups into savings',
      'Cash-flow forecast from your real account balance',
    ],
  },
  es: {
    title: 'Llega en 2027',
    items: [
      'Compartir en familia: un presupuesto para todo el hogar',
      'Facturas y clientes para independientes y pequeños negocios',
      'Informes de negocio, empleados y resúmenes de nómina',
      'Redondeos hacia tus ahorros',
      'Pronóstico de flujo de caja con tu saldo real',
    ],
  },
};

export function ComingIn2027({ language }: { language: 'en' | 'es' }): React.ReactElement {
  const t = ITEMS[language];
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 p-4 max-w-sm mx-auto">
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">{t.title}</p>
      <ul className="mt-2 space-y-1 text-sm text-gray-600 dark:text-slate-300">
        {t.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export const COMING_2027_FEATURES = new Set([
  'familyHub',
  'invoices',
  'employees',
  'payroll',
  'taxReports',
  'generator1099',
  'auditPrep',
  'vendorNegotiator',
  'departmentalBuckets',
  'fridayMeeting',
  'roundUps',
  'cashflowProphet',
  'apiAccess',
  'whiteLabel',
  'dedicatedManager',
  'prioritySupport',
]);
