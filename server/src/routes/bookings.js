import express from 'express';
import mongoose from 'mongoose';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import Appointment from '../models/Appointment.js';
import User from '../models/User.js';
import { getDisplayedPrice, mapConsultationTypeId } from '../utils/pricing.js';
import { env } from '../config.js';
import { sendBookingEmail, sendPrescriptionEmail, sendDualNotification, escapeHtml } from '../utils/email.js';
import { generateMeetLink } from '../utils/meet.js';
import { scheduleAppointmentReminder } from '../jobs.js';
import { getConsultationReminderTemplate } from '../utils/emailTemplates.js';
import { telegramService } from '../services/telegramService.js';
import { z } from 'zod';

const router = express.Router();

// Server-side helper to securely verify if a user is eligible for their 1st FREE Initial Consultation
export async function checkFreeConsultationEligibility({ userId, email, phone }) {
  try {
    const validObjectId = userId && mongoose.Types.ObjectId.isValid(String(userId)) ? String(userId) : null;

    if (validObjectId) {
      const userDoc = await User.findById(validObjectId).lean();
      if (userDoc?.hasUsedFreeConsultation) {
        return { eligible: false, reason: 'User has already used their free initial consultation' };
      }
    }
    if (email) {
      const normalizedEmail = String(email).toLowerCase().trim();
      const userByEmail = await User.findOne({ email: normalizedEmail }).lean();
      if (userByEmail?.hasUsedFreeConsultation) {
        return { eligible: false, reason: 'Email has already used their free initial consultation' };
      }
    }

    const orConditions = [];
    if (validObjectId) orConditions.push({ 'patient.id': validObjectId });
    if (email) orConditions.push({ 'patient.email': String(email).toLowerCase().trim() });
    if (phone && String(phone).trim().length >= 10) {
      const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
      if (cleanPhone.length === 10) {
        orConditions.push({ 'patient.phone': new RegExp(cleanPhone + '$') });
      }
    }

    if (orConditions.length === 0) {
      return { eligible: false, reason: 'Authentication required' };
    }

    const existingCount = await Appointment.countDocuments({
      $or: orConditions,
      status: { $ne: 'cancelled' }
    });

    if (existingCount > 0) {
      if (validObjectId) {
        await User.findByIdAndUpdate(validObjectId, { $set: { hasUsedFreeConsultation: true } }).catch(() => {});
      } else if (email) {
        await User.findOneAndUpdate(
          { email: String(email).toLowerCase().trim() },
          { $set: { hasUsedFreeConsultation: true } }
        ).catch(() => {});
      }
      return { eligible: false, reason: 'User already has prior consultations' };
    }

    return { eligible: true };
  } catch (err) {
    console.error('Error checking free consultation eligibility:', err);
    return { eligible: false, reason: 'Verification failed' };
  }
}

// Check if current logged-in user is eligible for the 1st free Initial Consultation
router.get('/appointments/free-eligibility', async (req, res) => {
  try {
    const resolvedUserId = req.session?.user?.id || (req.query.userId ? String(req.query.userId) : undefined);
    const resolvedEmail = req.session?.user?.email || (req.query.email ? String(req.query.email) : undefined);

    if (!resolvedUserId && !resolvedEmail) {
      return res.json({ eligible: true, authenticated: false });
    }
    const result = await checkFreeConsultationEligibility({
      userId: resolvedUserId,
      email: resolvedEmail,
      phone: req.query.phone ? String(req.query.phone) : undefined
    });
    return res.json({
      eligible: result.eligible,
      reason: result.reason,
      authenticated: true
    });
  } catch (error) {
    console.error('Error in free-eligibility endpoint:', error);
    return res.status(500).json({ eligible: true, error: 'Failed to check eligibility' });
  }
});

// Get pricing information for frontend
router.post('/pricing', async (req, res) => {
  try {
    const { consultationType, country, isFirstTime = false } = req.body;

    if (!consultationType) {
      return res.status(400).json({ error: 'Consultation type is required' });
    }

    // Verify first-time free eligibility server-side if user session exists
    let verifiedFirstTime = false;
    if (consultationType === 'initial' && req.session?.user) {
      const eligibility = await checkFreeConsultationEligibility({
        userId: req.session.user.id,
        email: req.session.user.email
      });
      verifiedFirstTime = eligibility.eligible;
    }

    // Get pricing using the new dynamic system
    const pricingData = await getDisplayedPrice(
      consultationType,
      req.ip,
      country || 'IN',
      verifiedFirstTime
    );

    return res.json({
      success: true,
      pricing: pricingData
    });

  } catch (error) {
    console.error('Error getting pricing:', error);
    return res.status(500).json({ error: 'Failed to get pricing information' });
  }
});

// Create test appointment for debugging
router.post('/appointments/create-test', async (req, res) => {
  try {
    // Optional overrides via JSON body
    const {
      patientName,
      patientEmail,
      patientPhone,
      patientCountry,
      date,
      time,
      typeId = 'initial',
      amount = 2500,
      currency = 'INR'
    } = req.body || {};

    const typeName = mapConsultationTypeId(String(typeId));

    const testAppointment = new Appointment({
      patient: {
        name: patientName || 'Test Patient',
        email: patientEmail || 'test@example.com',
        phone: patientPhone || '1234567890',
        country: patientCountry || 'IN'
      },
      doctor: {
        name: 'Dr. Ilango S. Prakasam',
        title: 'Sr. Nephrologist',
        qualifications: 'MD, DNB (Nephrology), MRCP (UK)',
        experience: '15+ Years Experience',
        email: env.OWNER_EMAIL || 'suyambu54321@gmail.com'
      },
      date: date || '2025-10-09',
      timeSlot: time || '10:00 AM IST',
      status: 'confirmed',
      meetLink: generateMeetLink(date || '2025-10-09', time || '10:00 AM IST'), 
      type: typeName,
      price: {
        amount: Number(amount) || 2500,
        currency: String(currency) || 'INR',
        symbol: (String(currency) === 'INR') ? '₹' : '$',
        region: patientCountry || 'IN'
      },
      intake: {
        description: 'Test consultation created via create-test endpoint', 
        documents: []
      }
    });
    
    await testAppointment.save();
    console.log('✅ Test appointment created:', testAppointment._id);
    
    res.json({ 
      success: true, 
      appointmentId: testAppointment._id,
      message: 'Appointment created successfully (test endpoint with overrides)',
      appointment: testAppointment
    });
  } catch (error) {
    console.error('Error creating test appointment:', error);
    res.status(500).json({ error: 'Failed to create test appointment' });
  }
});

// Check reminder status and upcoming appointments (for debugging)
router.get('/appointments/reminder-status', async (req, res) => {
  try {
    console.log('🔍 REMINDER STATUS: Checking upcoming appointments for reminders');

    // Get current time and 30 minutes from now
    const now = new Date();
    const thirtyMinutesLater = new Date(now.getTime() + 30 * 60 * 1000);
    const thirtyOneMinutesLater = new Date(now.getTime() + 31 * 60 * 1000);

    console.log('🔍 REMINDER STATUS: Current time:', now.toISOString());
    console.log('🔍 REMINDER STATUS: Checking for appointments between:', thirtyMinutesLater.toISOString(), 'and', thirtyOneMinutesLater.toISOString());

    // Find appointments starting in 30-31 minutes that haven't been reminded
    const upcomingAppointments = await Appointment.find({
      date: {
        $gte: thirtyMinutesLater.toISOString().split('T')[0], // Just the date part for comparison
      },
      status: { $ne: 'cancelled' },
      reminderSent: { $ne: true }
    }).sort({ date: 1, timeSlot: 1 });

    console.log(`🔍 REMINDER STATUS: Found ${upcomingAppointments.length} upcoming appointments`);

    // Also check recent appointments that should have been reminded
    const recentAppointments = await Appointment.find({
      date: {
        $gte: new Date(now.getTime() - 60 * 60 * 1000).toISOString().split('T')[0], // Last hour
        $lte: now.toISOString().split('T')[0]
      },
      status: { $ne: 'cancelled' }
    }).limit(10);

    return res.json({
      currentTime: now.toISOString(),
      checkWindow: {
        start: thirtyMinutesLater.toISOString(),
        end: thirtyOneMinutesLater.toISOString()
      },
      upcomingAppointments: upcomingAppointments.map(apt => ({
        id: apt._id,
        date: apt.date,
        timeSlot: apt.timeSlot,
        status: apt.status,
        reminderSent: apt.reminderSent,
        patientName: apt.patient?.name,
        patientEmail: apt.patient?.email
      })),
      recentAppointments: recentAppointments.map(apt => ({
        id: apt._id,
        date: apt.date,
        timeSlot: apt.timeSlot,
        status: apt.status,
        reminderSent: apt.reminderSent,
        patientName: apt.patient?.name
      })),
      telegramConfig: {
        botToken: !!env.TELEGRAM_BOT_TOKEN,
        chatId: !!env.DOCTOR_TELEGRAM_CHAT_ID,
        botInitialized: !!(telegramService && telegramService.bot)
      }
    });

  } catch (error) {
    console.error('❌ REMINDER STATUS ERROR:', error.message);
    return res.status(500).json({
      error: error.message,
      telegramConfig: {
        botToken: !!env.TELEGRAM_BOT_TOKEN,
        chatId: !!env.DOCTOR_TELEGRAM_CHAT_ID
      }
    });
  }
});

// List current user's appointments
router.get('/appointments/mine', requireAuth, async (req, res) => {
  try {
    const sessionUser = req.session.user;
    let q = {};
    if (sessionUser.role === 'doctor' || sessionUser.role === 'admin') {
      // doctor view: recent and upcoming
      q = {};
    } else {
      // Show appointments linked by id; also fallback to email if id wasn't set during creation
      const validObjId = sessionUser.id && mongoose.Types.ObjectId.isValid(String(sessionUser.id)) ? String(sessionUser.id) : null;
      const orConds = [];
      if (validObjId) orConds.push({ 'patient.id': validObjId });
      if (sessionUser.email) orConds.push({ 'patient.email': sessionUser.email.toLowerCase().trim() });
      q = orConds.length > 0 ? { $or: orConds } : { 'patient.email': '__none__' };
    }
    const list = await Appointment.find(q).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ appointments: list });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// Test endpoint to check if appointments exist (no auth for debugging)
router.get('/appointments/test', async (req, res) => {
  try {
    const appointments = await Appointment.find({})
      .sort({ date: 1, timeSlot: 1 })
      .limit(10)
      .lean();
    
    console.log(`🧪 TEST: Found ${appointments.length} appointments in database`);
    
    // Enhance appointments with full user data
    const enhancedAppointments = await Promise.all(
      appointments.map(async (apt) => {
        try {
          // Fetch full user data if patient ID exists
          if (apt.patient?.id) {
            const User = (await import('../models/User.js')).default;
            const fullUser = await User.findById(apt.patient.id).lean();
            if (fullUser) {
              console.log(`🧪 Found full user data for ${fullUser.email}:`, {
                phone: fullUser.phone,
                country: fullUser.country,
                name: fullUser.name
              });
              
              // Merge user data with appointment
              apt.patient = {
                ...apt.patient,
                phone: fullUser.phone,
                country: fullUser.country,
                name: fullUser.name
              };
            }
          }
          return apt;
        } catch (userError) {
          console.warn('Could not fetch user data:', userError);
          return apt;
        }
      })
    );
    
    if (enhancedAppointments.length > 0) {
      console.log('🧪 TEST: Enhanced first appointment:', enhancedAppointments[0]);
    }
    
    return res.json({ 
      appointments: enhancedAppointments,
      total: enhancedAppointments.length,
      message: 'This is a test endpoint without authentication (with enhanced user data)'
    });
  } catch (e) {
    console.error('Error in test endpoint:', e);
    return res.status(500).json({ error: 'Test endpoint failed' });
  }
});

// Cleanup endpoints disabled in production (Bug 5 fix)
router.get('/appointments/force-cleanup', requireRole('admin'), async (req, res) => {
  try {
    if (env.NODE_ENV === 'production') {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    console.log('🧹 FORCE CLEANUP: Starting...');
    const result = await Appointment.deleteMany({});
    console.log('🧹 FORCE CLEANUP: Done -', result.deletedCount, 'deleted');
    return res.json({ success: true, deleted: result.deletedCount });
  } catch (e) {
    console.error('🧹 FORCE CLEANUP ERROR:', e);
    return res.status(500).json({ error: e.message });
  }
});

// CLEANUP endpoint to remove all appointments (TESTING ONLY)
router.delete('/appointments/cleanup', requireRole('admin'), async (req, res) => {
  try {
    if (env.NODE_ENV === 'production') {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    console.log('🧹 CLEANUP: Starting cleanup process...');
    
    // First check how many appointments exist
    const countBefore = await Appointment.countDocuments({});
    console.log(`🧹 CLEANUP: Found ${countBefore} appointments before deletion`);
    
    // Delete all appointments
    const result = await Appointment.deleteMany({});
    console.log(`🧹 CLEANUP: Delete operation result:`, result);
    
    // Verify deletion
    const countAfter = await Appointment.countDocuments({});
    console.log(`🧹 CLEANUP: Found ${countAfter} appointments after deletion`);
    
    console.log(`🧹 CLEANUP: Successfully deleted ${result.deletedCount} appointments`);
    
    return res.json({ 
      message: 'All appointments deleted successfully',
      deletedCount: result.deletedCount,
      countBefore,
      countAfter,
      timestamp: new Date().toISOString()
    });
  } catch (e) {
    console.error('🧹 CLEANUP ERROR:', e);
    return res.status(500).json({ error: 'Cleanup failed', details: e.message });
  }
});

// Temporary debug endpoint without authentication (disabled in production)
router.get('/appointments/doctor-debug', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    if (env.NODE_ENV === 'production') {
      return res.status(404).json({ error: 'Endpoint not found' });
    }
    console.log('📋 DEBUG: Doctor appointments endpoint called');
    
    // Fetch all appointments
    const appointments = await Appointment.find({})
      .sort({ date: 1, timeSlot: 1 })
      .limit(100)
      .lean();
    
    return res.json({ 
      appointments,
      total: appointments.length,
      debug: 'NO_AUTH_ENDPOINT'
    });
  } catch (e) {
    console.error('DEBUG: Error fetching appointments:', e);
    return res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

function stripAptDocsArray(aptId, docs, source) {
  if (!Array.isArray(docs)) return [];
  return docs.map((doc, idx) => {
    if (typeof doc !== 'string') return doc;
    const pipeIdx = doc.indexOf('|');
    if (pipeIdx === -1) return doc;
    const filename = doc.slice(0, pipeIdx);
    const payload = doc.slice(pipeIdx + 1);
    if (payload.startsWith('http://') || payload.startsWith('https://')) {
      return doc;
    }
    return `${filename}|__deferred_apt__:${aptId}:${idx}:${source}`;
  });
}

// Doctor-specific appointments endpoint  
router.get('/appointments/doctor', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const includeDocs = req.query.includeDocs === '1';
    // Fetch all appointments for doctors (they can see all appointments)
    const rawAppointments = await Appointment.find({})
      .sort({ date: 1, timeSlot: 1 })
      .limit(100)
      .lean();

    const appointments = includeDocs
      ? rawAppointments
      : rawAppointments.map((apt) => {
          const aptId = String(apt._id);
          return {
            ...apt,
            files: stripAptDocsArray(aptId, apt.files, 'files'),
            documents: stripAptDocsArray(aptId, apt.documents, 'documents'),
            intake: apt.intake
              ? { ...apt.intake, documents: stripAptDocsArray(aptId, apt.intake.documents, 'intake') }
              : apt.intake,
          };
        });
    
    return res.json({ 
      appointments,
      total: appointments.length 
    });
  } catch (e) {
    console.error('Error fetching doctor appointments:', e);
    return res.status(500).json({ error: 'Failed to fetch doctor appointments' });
  }
});

// Add prescription to appointment
router.post('/appointments/:id/prescription', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { prescription } = req.body;
    
    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }
    
    // Add prescription to appointment
    appointment.prescription = prescription;
    await appointment.save();
    
    console.log(`✅ Prescription added to appointment ${id}`);

    // Best-effort: Email prescription to BOTH patient and doctor
    try {
      const meds = (prescription?.medicines || []).map((m) => {
        const parts = [escapeHtml(m.name)].filter(Boolean);
        if (m.dosage) parts.push(escapeHtml(m.dosage));
        if (m.frequency) parts.push(escapeHtml(m.frequency));
        const text = parts.join(' — ');
        return m.link ? `<li><a href="${escapeHtml(m.link)}">${text}</a></li>` : `<li>${text}</li>`;
      }).join('');

      const patientHtml = `
        <p>Dear ${escapeHtml(appointment.patient?.name || 'Patient')},</p>
        <p>Your digital prescription from the recent video consultation is attached below and also available on your profile.</p>
        ${prescription?.notes ? `<p><b>Notes:</b> ${escapeHtml(prescription.notes)}</p>` : ''}
        ${meds ? `<p><b>Medicines:</b></p><ul>${meds}</ul>` : ''}
        ${appointment.date && appointment.timeSlot ? `<p><b>Consultation:</b> ${escapeHtml(appointment.date)} at ${escapeHtml(appointment.timeSlot)}</p>` : ''}
        <p>— NephroConsult</p>
      `;

      const doctorHtml = `
        <p>Dear Dr. Ilango,</p>
        <p>A prescription has been saved and emailed to <strong>${escapeHtml(appointment.patient?.name || 'Patient')}</strong> (${escapeHtml(appointment.patient?.email || 'no email')}).</p>
        ${prescription?.notes ? `<p><b>Notes:</b> ${escapeHtml(prescription.notes)}</p>` : ''}
        ${meds ? `<p><b>Medicines:</b></p><ul>${meds}</ul>` : ''}
        ${appointment.date && appointment.timeSlot ? `<p><b>Consultation:</b> ${escapeHtml(appointment.date)} at ${escapeHtml(appointment.timeSlot)}</p>` : ''}
        <p>— NephroConsult</p>
      `;

      await sendDualNotification({
        patientEmail: appointment.patient?.email,
        patientSubject: 'Your prescription is available - NephroConsult',
        patientHtml,
        doctorSubject: `Prescription Sent to ${appointment.patient?.name || 'Patient'} - NephroConsult`,
        doctorHtml,
        category: 'prescription',
      });
    } catch (emailErr) {
      console.warn('⚠️ Failed to send prescription notifications (non-blocking):', emailErr.message);
    }

    return res.json({ message: 'Prescription added successfully', appointment });
  } catch (error) {
    console.error('Error adding prescription:', error);
    return res.status(500).json({ error: 'Failed to add prescription' });
  }
});

// Update appointment status
router.patch('/appointments/:id/status', requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }
    
    appointment.status = status;
    await appointment.save();

    // Notify BOTH patient and doctor on every video consultation status change
    try {
      const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
      const patientName = escapeHtml(appointment.patient?.name || 'Patient');
      const patientEmail = appointment.patient?.email;
      const siteUrl = env.FRONTEND_URL || 'https://nephroconsultation.com';

      const patientHtml = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: #006f6f; color: white; padding: 16px 20px; border-radius: 8px 8px 0 0;">
            <h2 style="margin: 0; font-size: 20px;">Video Consultation ${statusLabel}</h2>
          </div>
          <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
            <p style="margin-top: 0;">Dear ${patientName},</p>
            <p>Your video consultation status has been updated to <strong>${statusLabel}</strong>.</p>
            <p><strong>Date:</strong> ${escapeHtml(appointment.date || 'N/A')}<br/>
            <strong>Time:</strong> ${escapeHtml(appointment.timeSlot || 'N/A')}<br/>
            <strong>Type:</strong> ${escapeHtml(appointment.type || 'Consultation')}</p>
            ${appointment.meetLink && status === 'confirmed' ? `<p><a href="${escapeHtml(appointment.meetLink)}" style="background:#006f6f;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;">Join Video Consultation</a></p>` : ''}
            <p><a href="${siteUrl}/profile">View Your Profile & Prescriptions</a></p>
          </div>
        </div>
      `;

      const doctorHtml = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: #006f6f; color: white; padding: 16px 20px; border-radius: 8px 8px 0 0;">
            <h2 style="margin: 0; font-size: 18px;">Video Consultation Marked: ${statusLabel}</h2>
          </div>
          <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
            <p style="margin-top: 0;">Appointment status updated to <strong>${statusLabel}</strong> and patient has been notified.</p>
            <p><strong>Patient:</strong> ${patientName} (${escapeHtml(patientEmail || 'no email')})<br/>
            <strong>Date:</strong> ${escapeHtml(appointment.date || 'N/A')}<br/>
            <strong>Time:</strong> ${escapeHtml(appointment.timeSlot || 'N/A')}</p>
            <p><a href="${siteUrl}/admin">Open Admin Dashboard</a></p>
          </div>
        </div>
      `;

      await sendDualNotification({
        patientEmail,
        patientSubject: `Video Consultation ${statusLabel} - NephroConsult`,
        patientHtml,
        doctorSubject: `Video Consultation ${statusLabel}: ${appointment.patient?.name || 'Patient'} - NephroConsult`,
        doctorHtml,
        category: 'booking_status',
      });
    } catch (emailErr) {
      console.warn('⚠️ Failed to send appointment status notifications:', emailErr?.message);
    }
    
    console.log(`✅ Appointment ${id} status updated to ${status}`);
    return res.json({ message: 'Status updated successfully', appointment });
  } catch (error) {
    console.error('Error updating appointment status:', error);
    return res.status(500).json({ error: 'Failed to update status' });
  }
});

// Create appointment
router.post('/appointments', requireAuth, async (req, res) => {
  try {
    console.log('📋 Appointment creation request received');

    // Normalize both frontend payload shapes into the canonical schema format
    const rawBody = req.body || {};
    const normalizedBody = {
      ...rawBody,
      timeSlot: rawBody.timeSlot || rawBody.istTime || rawBody.time,
      typeId: rawBody.typeId || rawBody.type || rawBody.consultationType,
      patientPhone: rawBody.patientPhone || rawBody.patientInfo?.phone || rawBody.intake?.patientPhone || rawBody.intake?.patientInfo?.phone,
      patientCountry: rawBody.patientCountry || rawBody.country,
      intake: rawBody.intake || (rawBody.patientInfo || rawBody.documents ? {
        address: rawBody.patientInfo?.currentMedications || '',
        description: rawBody.patientInfo?.medicalHistory || '',
        documents: Array.isArray(rawBody.documents) ? rawBody.documents : [],
        patientPhone: rawBody.patientInfo?.phone,
        patientInfo: rawBody.patientInfo ? {
          phone: rawBody.patientInfo.phone,
          medicalHistory: rawBody.patientInfo.medicalHistory,
          currentMedications: rawBody.patientInfo.currentMedications,
        } : undefined
      } : undefined)
    };
    
    const schema = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      timeSlot: z.string().min(3),
      typeId: z.string().min(2),
      paymentMethod: z.enum(['card', 'paypal', 'bank']).optional(),
      // Add patient info fields
      patientPhone: z.string().optional(),
      patientCountry: z.string().optional(),
      intake: z
        .object({
          address: z.string().max(500).optional(),
          description: z.string().max(5000).optional(),
          documents: z.array(z.string()).max(10).optional(),
          patientPhone: z.string().optional(),
          patientInfo: z.object({
            phone: z.string().optional(),
            medicalHistory: z.string().optional(),
            currentMedications: z.string().optional(),
          }).optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(normalizedBody);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    const { date, timeSlot, typeId, paymentMethod = 'card', intake, patientPhone, patientCountry } = parsed.data;
    
    // Also check for phone in patientInfo if not in root level
    const extractedPhone = patientPhone || intake?.patientPhone || intake?.patientInfo?.phone;
    
    console.log('📋 Patient phone from request:', patientPhone);
    console.log('📋 Extracted phone:', extractedPhone);

    // Collision prevention
    const existing = await Appointment.findOne({ date, timeSlot, status: { $ne: 'cancelled' } });
    if (existing) return res.status(409).json({ error: 'Time slot already booked' });

    // Daily appointment limit check (max 2 appointments per day per user)
    const sessionUserId = req.session.user.id;
    const validSessionObjId = sessionUserId && mongoose.Types.ObjectId.isValid(String(sessionUserId)) ? String(sessionUserId) : null;

    const userTodayAppointments = await Appointment.countDocuments({
      date,
      $or: [
        ...(validSessionObjId ? [{ 'patient.id': validSessionObjId }] : []),
        ...(req.session.user.email ? [{ 'patient.email': req.session.user.email.toLowerCase() }] : [])
      ],
      status: { $ne: 'cancelled' }
    });
    if (userTodayAppointments >= 2) {
      return res.status(409).json({ error: 'Maximum 2 appointments allowed per day per user. Please choose a different date.' });
    }

    // Update user with phone/country if provided
    const updateData = {};
    if (extractedPhone && extractedPhone.trim()) updateData.phone = extractedPhone.trim();
    if (patientCountry) updateData.country = patientCountry;
    
    let userDoc = validSessionObjId
      ? await User.findById(validSessionObjId)
      : await User.findOne({ email: (req.session.user.email || '').toLowerCase() });

    if (userDoc && Object.keys(updateData).length > 0) {
      userDoc = await User.findByIdAndUpdate(
        userDoc._id,
        updateData,
        { new: true }
      );
      console.log('📱 Updated user profile:', updateData);
    }
    
    const country = patientCountry || userDoc?.country || 'IN'; // Default to India

    const normalizedTypeId = (typeId === 'Initial Consultation') ? 'initial' :
                             (typeId === 'Follow-up' || typeId === 'Follow-up Consultation') ? 'followup' :
                             (typeId === 'Urgent Consultation') ? 'urgent' : typeId.toLowerCase();

    // Security Check 1: Follow-up and Urgent consultations are ALWAYS paid
    if (normalizedTypeId !== 'initial') {
      return res.status(402).json({
        error: 'Payment required. Follow-up and Urgent consultations are paid services.'
      });
    }

    // Security Check 2: Verify user has never used their free 1st Initial Consultation (checks userId, email, and phone)
    const eligibility = await checkFreeConsultationEligibility({
      userId: userDoc?._id,
      email: userDoc?.email,
      phone: extractedPhone || userDoc?.phone
    });

    if (!eligibility.eligible) {
      return res.status(402).json({
        error: 'You have already used your free 1st Initial Consultation. Payment is required for subsequent consultations.',
        reason: eligibility.reason
      });
    }

    // Security Check 3: Atomically mark user's free consultation as used to prevent parallel/race condition abuse
    const claimedUser = await User.findOneAndUpdate(
      { _id: userDoc._id, hasUsedFreeConsultation: { $ne: true } },
      { $set: { hasUsedFreeConsultation: true } },
      { new: true }
    );

    if (!claimedUser) {
      return res.status(402).json({
        error: 'Free initial consultation has already been claimed for this account. Payment is required.'
      });
    }

    const isFirst = true;

    // Get pricing using the dynamic system (returns 0 for 1st initial consultation)
    const pricingData = await getDisplayedPrice('initial', req.ip, country, true);

    const typeName = mapConsultationTypeId('initial');

    const appointment = await Appointment.create({
      patient: {
        id: userDoc?._id,
        name: userDoc?.name,
        email: userDoc?.email,
        phone: extractedPhone || userDoc?.phone,
        country,
      },
      doctor: { 
        name: 'Dr. Ilango S. Prakasam',
        title: 'Sr. Nephrologist',
        qualifications: 'MD, DNB (Nephrology), MRCP (UK)',
        experience: '15+ Years Experience',
        email: env.OWNER_EMAIL || 'suyambu54321@gmail.com'
      },
      date,
      timeSlot,
      type: typeName,
      status: 'confirmed',
      price: {
        amount: 0,
        currency: pricingData.display.currency || 'INR',
        symbol: pricingData.display.currency === 'USD' ? '$' : '₹',
        region: country,
        discountApplied: true,
        displayPrice: 0,
        displayCurrency: pricingData.display.currency || 'INR',
        tier: pricingData.tier,
      },
      meetLink: generateMeetLink(date, timeSlot),
      intake: intake ? {
        address: intake.address || intake.patientInfo?.currentMedications || '',
        description: intake.description || intake.patientInfo?.medicalHistory || '',
        documents: intake.documents || [],
      } : undefined,
    });

    console.log('📋 Created FREE 1st initial consultation appointment with ID:', appointment._id);
    console.log('📋 Appointment intake saved:', appointment.intake);
    console.log('📋 Documents saved:', appointment.intake?.documents?.length || 0);

    // Schedule 10-min reminder email
    try { await scheduleAppointmentReminder(appointment); } catch {}

    // Send Telegram notification to doctor (best-effort)
    try {
      await telegramService.notifyNewAppointment({
        patientName: userDoc?.name,
        patientEmail: userDoc?.email,
        phone: userDoc?.phone,
        date: appointment.date,
        timeSlot: appointment.timeSlot,
        amount: appointment.price.amount,
        consultationType: appointment.type,
        symptoms: appointment.intake?.description,
        medicalHistory: appointment.intake?.address
      });
      console.log('📱 Telegram notification sent for new appointment');
    } catch (telegramError) {
      console.log('📱 Telegram notification failed (non-critical):', telegramError.message);
    }

    // Send confirmation email (best-effort)
    try {
      const confirmationHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Booking Confirmed - NephroConsult</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f8f9fa;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 12px;
              box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              width: 60px;
              height: 60px;
              background: linear-gradient(135deg, #006f6f, #004f4f);
              border-radius: 12px;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              color: white;
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 20px;
            }
            .success-box {
              background: #d4edda;
              border: 1px solid #c3e6cb;
              border-radius: 8px;
              padding: 20px;
              margin: 20px 0;
              text-align: center;
            }
            .info-box {
              background: #f8f9fa;
              border: 1px solid #dee2e6;
              border-radius: 8px;
              padding: 20px;
              margin: 20px 0;
            }
            .cta-button {
              display: inline-block;
              background: #006f6f;
              color: white;
              padding: 12px 24px;
              border-radius: 6px;
              text-decoration: none;
              font-weight: 600;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">N</div>
              <h1 style="color: #006f6f; margin: 0;">Booking Confirmed!</h1>
              <p style="color: #666;">NephroConsult - International Kidney Care</p>
            </div>
            
            <div class="success-box">
              <h3 style="color: #155724; margin-top: 0;">Your consultation has been successfully booked!</h3>
              <p><strong>Patient:</strong> ${userDoc?.name}</p>
              <p><strong>Doctor:</strong> Dr. Ilango S. Prakasam (Sr. Nephrologist)</p>
              <p><strong>Qualifications:</strong> MD, DNB (Nephrology), MRCP (UK)</p>
              <p><strong>Experience:</strong> 15+ Years Experience</p>
              <p><strong>Date:</strong> ${date}</p>
              <p><strong>Time:</strong> ${timeSlot}</p>
              <p><strong>Type:</strong> ${typeName}</p>
              <p><strong>Amount:</strong> FREE (${appointment.price.symbol}0 ${appointment.price.currency} - 1st Initial Consultation Offer)</p>
            </div>
            
            <div class="info-box">
              <h4 style="margin-top: 0; color: #006f6f;">What to Prepare:</h4>
              <ul style="margin: 10px 0; padding-left: 20px;">
                <li>List of current medications</li>
                <li>Recent test reports and medical documents</li>
                <li>List of symptoms or concerns</li>
                <li>Ensure stable internet connection</li>
              </ul>
            </div>
            
            <div style="text-align: center;">
              <a href="${appointment.meetLink}" class="cta-button">
                Join Video Consultation
              </a>
            </div>
            
            <p style="margin-top: 30px;">You will receive a reminder email 1 hour before your consultation.</p>
            
            <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 14px;">
              <p>Need help? Contact us at support@nephroconsult.com</p>
              <p>© 2024 NephroConsult. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;
      
      const doctorHtml = `
        <p>Dear Doctor,</p>
        <p>A new consultation (1st Free Initial Consultation) has been booked.</p>
        <p><strong>Patient:</strong> ${escapeHtml(userDoc?.name || 'Unknown')} (${escapeHtml(userDoc?.email || 'no-email')})<br/>
        <strong>Phone:</strong> ${escapeHtml(extractedPhone || userDoc?.phone || 'N/A')}<br/>
        <strong>Date:</strong> ${escapeHtml(date)}<br/>
        <strong>Time:</strong> ${escapeHtml(timeSlot)}<br/>
        <strong>Type:</strong> ${escapeHtml(typeName)}<br/>
        <strong>Amount:</strong> FREE (${appointment.price.symbol}0 ${appointment.price.currency} - 1st Initial Consultation)</p>
        <p><a href="${appointment.meetLink}">Meet Link</a></p>
      `;

      await sendDualNotification({
        patientEmail: userDoc?.email,
        patientSubject: 'Booking Confirmed - NephroConsult',
        patientHtml: confirmationHtml,
        doctorSubject: 'New Consultation Booked - NephroConsult',
        doctorHtml,
        category: 'booking',
      });
    } catch (e) {
      // ignore
    }

    return res.json({ appointment });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to create appointment' });
  }
});

// Get appointment single document on demand
router.get('/appointments/:id/document/:docIndex', requireAuth, async (req, res) => {
  try {
    const idSchema = z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) });
    const idParsed = idSchema.safeParse({ id: req.params.id });
    if (!idParsed.success) return res.status(400).json({ error: 'Invalid id' });
    const idx = parseInt(req.params.docIndex, 10);
    if (Number.isNaN(idx) || idx < 0) return res.status(400).json({ error: 'Invalid document index' });

    const appt = await Appointment.findById(idParsed.data.id).select('patient files documents intake.documents').lean();
    if (!appt) return res.status(404).json({ error: 'Not found' });

    const me = req.session.user;
    if (me.role !== 'doctor' && me.role !== 'admin' && String(appt.patient?.id) !== String(me.id)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const source = String(req.query.source || 'files');
    const arr =
      source === 'intake'
        ? appt.intake?.documents
        : source === 'documents'
        ? appt.documents
        : appt.files;
    const doc = Array.isArray(arr) ? arr[idx] : undefined;
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    return res.json({ success: true, doc });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch appointment document' });
  }
});

// Get appointment by id
router.get('/appointments/:id', requireAuth, async (req, res) => {
  try {
    const idSchema = z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) });
    const idParsed = idSchema.safeParse(req.params);
    if (!idParsed.success) return res.status(400).json({ error: 'Invalid id' });
    const appt = await Appointment.findById(idParsed.data.id).lean();
    if (!appt) return res.status(404).json({ error: 'Not found' });
    // authorization: patient can view own; doctor/admin can view all
    const me = req.session.user;
    if (me.role === 'doctor' || me.role === 'admin' || String(appt.patient.id) === String(me.id)) {
      return res.json({ appointment: appt });
    }
    return res.status(403).json({ error: 'Forbidden' });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch appointment' });
  }
});

// Test Telegram configuration and send test notification
router.post('/appointments/test-telegram', async (req, res) => {
  try {
    console.log('🧪 TELEGRAM TEST: Testing Telegram configuration');

    // Check if Telegram service is available
    if (!telegramService || !telegramService.bot) {
      console.log('❌ Telegram service not initialized');
      return res.json({
        success: false,
        error: 'Telegram service not initialized',
        config: {
          botToken: !!env.TELEGRAM_BOT_TOKEN,
          chatId: !!env.DOCTOR_TELEGRAM_CHAT_ID
        }
      });
    }

    // Send test message
    const testMessage = `
🧪 <b>TELEGRAM TEST MESSAGE</b>

✅ Bot is working!
⏰ Current time: ${new Date().toLocaleString()}
📊 Server status: Active

<i>This is a test message to verify Telegram notifications are working.</i>
    `.trim();

    await telegramService.bot.sendMessage(env.DOCTOR_TELEGRAM_CHAT_ID, testMessage, { parse_mode: 'HTML' });

    console.log('✅ Telegram test message sent successfully');
    return res.json({
      success: true,
      message: 'Telegram test message sent successfully'
    });

  } catch (error) {
    console.error('❌ Telegram test failed:', error.message);
    return res.json({
      success: false,
      error: error.message,
      config: {
        botToken: !!env.TELEGRAM_BOT_TOKEN,
        chatId: !!env.DOCTOR_TELEGRAM_CHAT_ID
      }
    });
  }
});

export default router;
