export type ProfessionId = 'creative' | 'corporate' | 'eco' | 'tech' | 'medical';

export interface ProfessionPresetCategory {
  name: string;
  color: string;
  budget: number;
}

export interface ProfessionConfig {
  id: ProfessionId;
  labelEn: string;
  labelEs: string;
  descriptionEn: string;
  descriptionEs: string;
  aiFocus: string;
  categories: ProfessionPresetCategory[];
}

export const PROFESSIONS: Record<ProfessionId, ProfessionConfig> = {
  creative: {
    id: 'creative',
    labelEn: 'Creative / Designer',
    labelEs: 'Creativo / Diseñador',
    descriptionEn: 'Software subscriptions, studio gear, client projects & irregular income.',
    descriptionEs: 'Suscripciones de diseño, equipo de estudio, proyectos e ingresos variables.',
    aiFocus: 'Prioritize creative software/gear ROI, irregular freelance cashflow smoothing, and deductible studio expenses.',
    categories: [
      { name: 'Software & Tools', color: '#8B5CF6', budget: 150 },
      { name: 'Studio & Gear', color: '#EC4899', budget: 250 },
      { name: 'Food', color: '#10B981', budget: 450 },
      { name: 'Transport', color: '#3B82F6', budget: 180 },
      { name: 'Utilities', color: '#F59E0B', budget: 250 },
      { name: 'Income', color: '#10B981', budget: 0 },
      { name: 'Other', color: '#64748B', budget: 100 },
    ],
  },
  corporate: {
    id: 'corporate',
    labelEn: 'Corporate / Finance',
    labelEs: 'Corporativo / Finanzas',
    descriptionEn: 'Executive travel, client dining, commuting & long-term wealth pacing.',
    descriptionEs: 'Viajes ejecutivos, comidas con clientes, transporte y metas de ahorro.',
    aiFocus: 'Prioritize savings rate, client dining & travel efficiency, and monthly cashflow discipline.',
    categories: [
      { name: 'Client Dining', color: '#2563EB', budget: 250 },
      { name: 'Travel & Transit', color: '#0EA5E9', budget: 300 },
      { name: 'Food', color: '#10B981', budget: 450 },
      { name: 'Utilities', color: '#F59E0B', budget: 280 },
      { name: 'Entertainment', color: '#8B5CF6', budget: 180 },
      { name: 'Income', color: '#10B981', budget: 0 },
      { name: 'Other', color: '#64748B', budget: 120 },
    ],
  },
  eco: {
    id: 'eco',
    labelEn: 'Eco-Friendly / Sustainability',
    labelEs: 'Ecológico / Sostenibilidad',
    descriptionEn: 'Conscious groceries, low-impact transit, home energy & mindful spending.',
    descriptionEs: 'Alimentación consciente, movilidad limpia, energía del hogar y consumo responsable.',
    aiFocus: 'Prioritize mindful consumption, local food & clean transit efficiency, and reducing recurring waste.',
    categories: [
      { name: 'Food', color: '#10B981', budget: 450 },
      { name: 'Transport', color: '#3B82F6', budget: 160 },
      { name: 'Utilities', color: '#F59E0B', budget: 240 },
      { name: 'Sustainable Goods', color: '#059669', budget: 150 },
      { name: 'Entertainment', color: '#8B5CF6', budget: 120 },
      { name: 'Income', color: '#10B981', budget: 0 },
      { name: 'Other', color: '#64748B', budget: 100 },
    ],
  },
  tech: {
    id: 'tech',
    labelEn: 'Tech / Developer',
    labelEs: 'Tecnología / Desarrollador',
    descriptionEn: 'Cloud & AI subscriptions, hardware upgrades, home office & high-rate saving.',
    descriptionEs: 'Suscripciones cloud e IA, hardware, oficina en casa y ahorro acelerado.',
    aiFocus: 'Prioritize SaaS/cloud/AI subscription hygiene, hardware amortization, and high savings rate.',
    categories: [
      { name: 'Cloud & AI Tools', color: '#0891B2', budget: 160 },
      { name: 'Hardware & Setup', color: '#6366F1', budget: 250 },
      { name: 'Food', color: '#10B981', budget: 500 },
      { name: 'Utilities', color: '#F59E0B', budget: 280 },
      { name: 'Transport', color: '#3B82F6', budget: 160 },
      { name: 'Income', color: '#10B981', budget: 0 },
      { name: 'Other', color: '#64748B', budget: 100 },
    ],
  },
  medical: {
    id: 'medical',
    labelEn: 'Medical / Healthcare',
    labelEs: 'Médico / Salud',
    descriptionEn: 'Licensing & CME, medical supplies, commuting & quarterly tax reserves.',
    descriptionEs: 'Licencias y educación continua, insumos médicos, transporte y reserva fiscal.',
    aiFocus: 'Prioritize CME/licensing deductions, malpractice/supply tracking, and quarterly tax vault reserves.',
    categories: [
      { name: 'CME & Licensing', color: '#E11D48', budget: 220 },
      { name: 'Medical Supplies', color: '#FB7185', budget: 180 },
      { name: 'Food', color: '#10B981', budget: 500 },
      { name: 'Transport', color: '#3B82F6', budget: 240 },
      { name: 'Utilities', color: '#F59E0B', budget: 300 },
      { name: 'Income', color: '#10B981', budget: 0 },
      { name: 'Other', color: '#64748B', budget: 120 },
    ],
  },
};

export const PROFESSION_LIST: ProfessionConfig[] = Object.values(PROFESSIONS);

export function getProfessionConfig(id?: string | null): ProfessionConfig {
  if (id && id in PROFESSIONS) {
    return PROFESSIONS[id as ProfessionId];
  }
  return PROFESSIONS.eco;
}
