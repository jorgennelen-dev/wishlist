export type Reservation = {
  reserved_by: string;
  reserved_at: string;
};

export type Gift = {
  id: string;
  title: string;
  category: string;
  description: string | null;
  url: string | null;
  image_url: string | null;
  sort_order: number;
  reservation: Reservation | null;
};

export const GIFT_SELECT =
  'id,title,category,description,url,image_url,sort_order,reservation:reservations(reserved_by,reserved_at)';

export type ReserveResult =
  | { ok: true; code: string; reserved_by: string; reserved_at: string }
  | { ok: false; error: 'invalid_name' | 'not_found' | 'already_reserved'; reserved_by?: string };

export type ReleaseResult = { ok: true } | { ok: false; error: 'not_reserved' | 'wrong_code' };
