import express from 'express';
import { requireRole } from '../middlewares/auth.js';
import Appointment from '../models/Appointment.js';
import { sendPrescriptionEmail, sendEmail, sendDualNotification, escapeHtml } from '../utils/email.js';
import { z } from 'zod';

const router = express.Router();

router.get('/stats', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const [total, completed, pending] = await Promise.all([
      Appointment.countDocuments({}),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({ status: { $in: ['pending', 'confirmed'] } }),
    ]);

    return res.json({
      totalConsultations: total,
      completedConsultations: completed,
      activeConsultations: pending,
    });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

router.get('/appointments', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const list = await Appointment.find({}).sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ appointments: list });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

router.post('/appointments/:id/prescription', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const medSchema = z.object({
      name: z.string().min(1).max(200),
      dosage: z.string().max(100).optional().default(''),
      frequency: z.string().max(100).optional().default(''),
      link: z.string().url().max(500).optional().default(''),
    });
    const schema = z.object({
      notes: z.string().max(5000).optional().default(''),
      medicines: z.array(medSchema).optional().default([]),
      nextConsultationDate: z.union([z.string().datetime().optional(), z.null()]).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    const { notes, medicines, nextConsultationDate } = parsed.data;
    const nextDate = nextConsultationDate ? new Date(nextConsultationDate) : undefined;
    const appt = await Appointment.findByIdAndUpdate(
      req.params.id,
      { $set: { prescription: { notes, medicines, nextConsultationDate: nextDate } } },
      { new: true }
    );
    if (!appt) return res.status(404).json({ error: 'Not found' });

    // Notify BOTH patient and doctor
    try {
      const meds = (medicines || []).map(m => {
        const parts = [escapeHtml(m.name)];
        if (m.dosage) parts.push(escapeHtml(m.dosage));
        if (m.frequency) parts.push(escapeHtml(m.frequency));
        const text = parts.join(' — ');
        return m.link ? `<li><a href="${escapeHtml(m.link)}">${text}</a></li>` : `<li>${text}</li>`;
      }).join('');

      const patientHtml = `<p>Dear ${escapeHtml(appt.patient.name)},</p>
         <p>Your prescription from the recent consultation is now available.</p>
         ${notes ? `<p><b>Notes:</b> ${escapeHtml(notes)}</p>` : ''}
         ${meds ? `<p><b>Medicines:</b></p><ul>${meds}</ul>` : ''}
         ${nextConsultationDate ? `<p>Next consultation date: ${new Date(nextConsultationDate).toLocaleDateString()}</p>` : ''}
         <p>You can also view it anytime on your profile page.</p>
         <p>— NephroConsult</p>`;

      const doctorHtml = `<p>Dear Dr. Ilango,</p>
         <p>Prescription saved and delivered to <strong>${escapeHtml(appt.patient.name)}</strong> (${escapeHtml(appt.patient.email)}).</p>
         ${notes ? `<p><b>Notes:</b> ${escapeHtml(notes)}</p>` : ''}
         ${meds ? `<p><b>Medicines:</b></p><ul>${meds}</ul>` : ''}
         <p>— NephroConsult</p>`;

      await sendDualNotification({
        patientEmail: appt.patient.email,
        patientSubject: 'Your prescription is available - NephroConsult',
        patientHtml,
        doctorSubject: `Prescription Sent to ${appt.patient.name} - NephroConsult`,
        doctorHtml,
        category: 'prescription',
      });
    } catch {}

    return res.json({ appointment: appt });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update prescription' });
  }
});

router.post('/appointments/:id/complete', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const appt = await Appointment.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'completed' } },
      { new: true }
    );
    if (!appt) return res.status(404).json({ error: 'Not found' });

    try {
      const patientHtml = `<p>Dear ${escapeHtml(appt.patient.name)},</p>
         <p>Your consultation on ${escapeHtml(appt.date)} at ${escapeHtml(appt.timeSlot)} has been marked as completed.</p>
         <p>${appt.prescription ? 'A prescription has been added to your profile.' : ''}</p>
         <p>— NephroConsult</p>`;

      const doctorHtml = `<p>Dear Dr. Ilango,</p>
         <p>The consultation with <strong>${escapeHtml(appt.patient.name)}</strong> (${escapeHtml(appt.patient.email)}) on ${escapeHtml(appt.date)} at ${escapeHtml(appt.timeSlot)} has been marked completed.</p>
         <p>— NephroConsult</p>`;

      await sendDualNotification({
        patientEmail: appt.patient.email,
        patientSubject: 'Consultation Completed - NephroConsult',
        patientHtml,
        doctorSubject: `Consultation Completed: ${appt.patient.name} - NephroConsult`,
        doctorHtml,
        category: 'consultation',
      });
    } catch {}

    return res.json({ appointment: appt });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to complete appointment' });
  }
});

export default router;
