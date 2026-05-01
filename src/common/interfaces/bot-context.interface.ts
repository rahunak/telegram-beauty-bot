import { Context } from 'telegraf';

export interface SessionData {
  cart?: Array<{ productId: string; quantity: number }>;
  orderStep?: 'awaiting_phone' | 'awaiting_address';
  phone?: string;
  address?: string;
  addingProduct?: {
    step: 'name' | 'price' | 'stock';
    name?: string;
    price?: number;
    stock?: number;
  };
  editingProduct?: string;
  editingField?: 'price' | 'stock';
  addingAdmin?: boolean;
  bookingStep?: 'selecting_service' | 'selecting_date' | 'selecting_time' | 'adding_notes';
  selectedServiceId?: string;
  selectedDate?: string;
  selectedTime?: string;
  bookingNotes?: string;
  addingService?: {
    step: 'name' | 'description' | 'price' | 'duration';
    name?: string;
    description?: string;
    price?: number;
    duration?: number;
  };
  editingService?: string;
  editingServiceField?: 'name' | 'description' | 'price' | 'duration';
}

export interface BotContext extends Context {
  session: SessionData;
}
