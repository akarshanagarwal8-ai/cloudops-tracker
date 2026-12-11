import * as incidentService from '../services/incident.service.js';

export const createIncident = async (req, res) => {
  const incident = await incidentService.createIncident(req.validatedBody, req.user._id);
  return res.status(201).json({ success: true, data: { incident } });
};

export const listIncidents = async (req, res) => {
  const result = await incidentService.listIncidents(req.user._id, req.validatedQuery);
  return res.status(200).json({ success: true, data: result });
};

export const getIncidentById = async (req, res) => {
  const incident = await incidentService.getIncidentById(req.validatedParams.id, req.user._id);
  return res.status(200).json({ success: true, data: { incident } });
};

export const updateIncident = async (req, res) => {
  const incident = await incidentService.updateIncident(
    req.validatedParams.id,
    req.user._id,
    req.validatedBody,
  );
  return res.status(200).json({ success: true, data: { incident } });
};

export const updateIncidentStatus = async (req, res) => {
  const incident = await incidentService.updateIncidentStatus(
    req.validatedParams.id,
    req.user._id,
    req.validatedBody,
  );
  return res.status(200).json({ success: true, data: { incident } });
};

export const deleteIncident = async (req, res) => {
  await incidentService.deleteIncident(req.validatedParams.id, req.user._id);
  return res.status(200).json({ success: true, message: 'Incident deleted successfully' });
};
