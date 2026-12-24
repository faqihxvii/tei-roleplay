import type { ClientMessage } from '../../../room/src/protocol';

export type Send = (message: ClientMessage) => void;
