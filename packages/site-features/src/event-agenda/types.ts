export interface SfAgendaItem {
  id?: number;
  scheduleDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  title: string;
  description?: string | null;
  /** imageUrl, or the linked media's file URL. */
  imageUrl?: string | null;
  sortOrder?: number | null;
}

export interface SfAgendaFlyer {
  url: string;
  title: string;
}

export interface SfEventAgenda {
  items: SfAgendaItem[];
  flyer: SfAgendaFlyer | null;
}
