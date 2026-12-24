'use client';

import { type ReactNode, useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import type { DriveBackupStatus } from '@/domain/drive-backup';
import type { Transaction } from '@/domain/transactions';
import { BackupManager } from './BackupManager';
import { CardsManager } from './CardsManager';
import { CategoriesManager } from './CategoriesManager';
import { CsvExportSection } from './CsvExportSection';
import { DriveBackupSection } from './DriveBackupSection';

export type ConfigSectionId = 'cards' | 'categories' | 'drive' | 'json' | 'csv';

interface ConfigViewProps {
  cards: Card[];
  categories: Category[];
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  selectedMonthKey: string;
  currentMonthKey: string;
  driveBackupStatus: DriveBackupStatus;
  initialOpenSection?: ConfigSectionId | null;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

interface ConfigAccordionCardProps {
  id: ConfigSectionId;
  title: string;
  summary: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function ConfigAccordionCard({
  id,
  title,
  summary,
  isOpen,
  onToggle,
  children,
}: ConfigAccordionCardProps) {
  const panelId = `config-panel-${id}`;
  const triggerId = `config-trigger-${id}`;

  return (
    <div className={`accordion-card ${isOpen ? 'open' : ''}`}>
      <h2 className="accordion-heading">
        <button
          id={triggerId}
          type="button"
          className="accordion-trigger"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <span className="accordion-title-group">
            <span className="accordion-title">{title}</span>
            <span className="accordion-summary">{summary}</span>
          </span>
          <span className="accordion-chevron" aria-hidden="true">
            ▾
          </span>
        </button>
      </h2>
      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          className="accordion-panel"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function ConfigView({
  cards,
  categories,
  transactions,
  categoriesById,
  cardsById,
  selectedMonthKey,
  currentMonthKey,
  driveBackupStatus,
  initialOpenSection = null,
  onFeedback,
}: ConfigViewProps) {
  const [openSections, setOpenSections] = useState<
    Record<ConfigSectionId, boolean>
  >({
    cards: initialOpenSection === 'cards',
    categories: initialOpenSection === 'categories',
    drive: initialOpenSection === 'drive',
    json: initialOpenSection === 'json',
    csv: initialOpenSection === 'csv',
  });

  function toggleSection(id: ConfigSectionId) {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const cardsSummary =
    cards.length === 0
      ? 'Nenhum cadastrado'
      : cards.length === 1
        ? '1 cadastrado'
        : `${cards.length} cadastrados`;

  const categoriesSummary =
    categories.length === 1
      ? '1 cadastrada'
      : `${categories.length} cadastradas`;

  const driveSummary = !driveBackupStatus.configured
    ? 'Não configurado'
    : driveBackupStatus.connected
      ? 'Conectado'
      : 'Não conectado';

  return (
    <section aria-label="Configurações" className="config-accordion-list">
      <ConfigAccordionCard
        id="cards"
        title="Cartões"
        summary={cardsSummary}
        isOpen={openSections.cards}
        onToggle={() => toggleSection('cards')}
      >
        <CardsManager
          cards={cards}
          transactions={transactions}
          selectedMonthKey={selectedMonthKey}
          currentMonthKey={currentMonthKey}
          onFeedback={onFeedback}
        />
      </ConfigAccordionCard>

      <ConfigAccordionCard
        id="categories"
        title="Categorias"
        summary={categoriesSummary}
        isOpen={openSections.categories}
        onToggle={() => toggleSection('categories')}
      >
        <CategoriesManager
          categories={categories}
          onFeedback={onFeedback}
        />
      </ConfigAccordionCard>

      <ConfigAccordionCard
        id="drive"
        title="Backup Google Drive"
        summary={driveSummary}
        isOpen={openSections.drive}
        onToggle={() => toggleSection('drive')}
      >
        <DriveBackupSection
          status={driveBackupStatus}
          onFeedback={onFeedback}
        />
      </ConfigAccordionCard>

      <ConfigAccordionCard
        id="json"
        title="Backup JSON"
        summary="Exportar e importar"
        isOpen={openSections.json}
        onToggle={() => toggleSection('json')}
      >
        <BackupManager
          cards={cards}
          categories={categories}
          transactions={transactions}
          onFeedback={onFeedback}
        />
      </ConfigAccordionCard>

      <ConfigAccordionCard
        id="csv"
        title="Exportar CSV"
        summary="Planilha Excel / Google Sheets"
        isOpen={openSections.csv}
        onToggle={() => toggleSection('csv')}
      >
        <CsvExportSection
          transactions={transactions}
          categoriesById={categoriesById}
          cardsById={cardsById}
          selectedMonthKey={selectedMonthKey}
          onFeedback={onFeedback}
        />
      </ConfigAccordionCard>
    </section>
  );
}
