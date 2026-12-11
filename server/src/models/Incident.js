import mongoose from 'mongoose';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../constants/incident.constants.js';

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    fromStatus: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: null,
    },
    toStatus: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false, id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      immutable: true,
      unique: true,
      match: /^INC-\d{8}-[A-F0-9]{8}$/,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: true,
      enum: INCIDENT_CATEGORIES,
    },
    priority: {
      type: String,
      required: true,
      enum: INCIDENT_PRIORITIES,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
      validate: {
        validator: (entries) => entries.length <= 3,
        message: 'Incident status history cannot exceed three entries',
      },
    },
  },
  { timestamps: true, versionKey: false },
);

incidentSchema.index({ createdBy: 1, createdAt: -1, _id: -1 });
incidentSchema.index({ createdBy: 1, status: 1, createdAt: -1, _id: -1 });

const Incident = mongoose.models.Incident ?? mongoose.model('Incident', incidentSchema);

export default Incident;
