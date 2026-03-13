/**
 * Tipos compartilhados entre frontend e backend.
 * Fonte única de verdade para enums e interfaces de domínio.
 */

// ============================================
// ENUMS / STATUS TYPES
// ============================================

export type StationStatus = 'active' | 'idle' | 'waiting' | 'maintenance';
export type ProjectStatus = 'planned' | 'in-progress' | 'completed' | 'paused' | 'draft';
export type WorkItemStatus = 'in-progress' | 'completed' | 'failed' | 'burned';
export type MachineStatus = 'available' | 'in-use' | 'maintenance';
export type ProductionAction = 'START' | 'FINISH' | 'PAUSE' | 'RESUME';
export type ProductionStatus = 'OK' | 'NOK' | 'REWORK';
export type QualityResult = 'approved' | 'rejected';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type ActionTaken = 'scrap' | 'rework' | 'concession';
export type DowntimeCategory = 'Setup' | 'Maintenance' | 'Material' | 'Quality' | 'Other';
export type AlertType = 'bottleneck' | 'delay' | 'quality' | 'maintenance' | 'estufa-complete';
export type BatchStatus = 'in-progress' | 'completed';
export type AutoclaveCycleType = 'secagem' | 'impregnacao';
export type AutoclaveSlotStatus = 'planned' | 'locked' | 'active' | 'completed';
export type AutoclaveCartStatus = 'complete' | 'incomplete' | 'blocked';
