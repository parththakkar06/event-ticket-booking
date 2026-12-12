import type { components } from './schema';

type Schemas = components['schemas'];

export type User = Schemas['UserResponse'];
export type RegisterRequest = Schemas['RegisterRequest'];
export type LoginRequest = Schemas['LoginRequest'];
export type TokenResponse = Schemas['TokenResponse'];
export type Event = Schemas['EventResponse'];
export type EventPage = Schemas['EventPage'];
export type Category = Schemas['Category'];
export type Booking = Schemas['BookingResponse'];

export type BookingPage = Schemas['BookingPage'];
export type EventSnapshot = Schemas['EventSnapshotResponse'];

export type EventCreate = Schemas['EventCreate'];
export type EventUpdate = Schemas['EventUpdate'];
