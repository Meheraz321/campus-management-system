import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import mongoose from 'mongoose';
import { createServer as createViteServer } from 'vite';
import { connectMongo } from './src/db/mongo.ts';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  return fallback;
}

// Generic flexible Mongoose model helper so all fields & IDs work smoothly
function getCollectionModel(
  collectionName: string,
  idField: string
): mongoose.Model<Record<string, any>> {
  if (mongoose.models[collectionName]) {
    return mongoose.models[collectionName] as mongoose.Model<Record<string, any>>;
  }
  const schema = new mongoose.Schema<Record<string, any>>(
    {
      [idField]: { type: String, required: true, unique: true },
    },
    {
      strict: false,
      timestamps: true,
    }
  );
  return mongoose.model<Record<string, any>>(collectionName, schema, collectionName);
}

const UserModel = getCollectionModel('users', 'uid');
const TeacherModel = getCollectionModel('teachers', 'id');
const StudentModel = getCollectionModel('students', 'id');
const NoticeModel = getCollectionModel('notices', 'id');
const AttendanceModel = getCollectionModel('attendance', 'id');
const RoutineModel = getCollectionModel('routines', 'id');
const MaterialModel = getCollectionModel('materials', 'id');
const LeaveModel = getCollectionModel('leaves', 'id');
const SettingsModel = getCollectionModel('settings', 'key');

async function upsertByKey(
  Model: mongoose.Model<Record<string, any>>,
  key: string,
  payload: Record<string, any>
) {
  const docId = payload[key] || payload.id || `rec-${Date.now()}`;
  const docData = { ...payload, [key]: docId };
  return Model.findOneAndUpdate(
    { [key]: docId },
    { $set: docData },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  ).lean();
}

// Health / Status check
app.get('/api/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.json({
    status: isConnected ? 'ok' : 'disconnected',
    database: 'mongodb',
    timestamp: new Date().toISOString(),
  });
});

// Teachers API
app.get('/api/teachers', async (req, res) => {
  try {
    const list = await TeacherModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch teachers') });
  }
});

app.post('/api/teachers', async (req, res) => {
  try {
    const saved = await upsertByKey(TeacherModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save teacher') });
  }
});

app.delete('/api/teachers/:id', async (req, res) => {
  try {
    const deleted = await TeacherModel.findOneAndDelete({ id: req.params.id }).lean();
    res.json({ success: true, deleted });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to delete teacher') });
  }
});

// Students API
app.get('/api/students', async (req, res) => {
  try {
    const list = await StudentModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch students') });
  }
});

app.post('/api/students', async (req, res) => {
  try {
    const saved = await upsertByKey(StudentModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save student') });
  }
});

app.delete('/api/students/:id', async (req, res) => {
  try {
    const deleted = await StudentModel.findOneAndDelete({ id: req.params.id }).lean();
    res.json({ success: true, deleted });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to delete student') });
  }
});

// Registered Users API
app.get('/api/users', async (req, res) => {
  try {
    const list = await UserModel.find({}).sort({ registered_at: -1, createdAt: -1 }).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch users') });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const saved = await upsertByKey(UserModel, 'uid', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save user') });
  }
});

app.delete('/api/users/:uid', async (req, res) => {
  try {
    const deleted = await UserModel.findOneAndDelete({ uid: req.params.uid }).lean();
    res.json({ success: true, deleted });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to delete user') });
  }
});

// Notices API
app.get('/api/notices', async (req, res) => {
  try {
    const list = await NoticeModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch notices') });
  }
});

app.post('/api/notices', async (req, res) => {
  try {
    const saved = await upsertByKey(NoticeModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save notice') });
  }
});

app.delete('/api/notices/:id', async (req, res) => {
  try {
    const deleted = await NoticeModel.findOneAndDelete({ id: req.params.id }).lean();
    res.json({ success: true, deleted });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to delete notice') });
  }
});

// Attendance API
app.get('/api/attendance', async (req, res) => {
  try {
    const list = await AttendanceModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch attendance') });
  }
});

app.post('/api/attendance', async (req, res) => {
  try {
    const records: Record<string, any>[] = Array.isArray(req.body) ? req.body : [req.body];
    const savedList = [];
    for (const item of records) {
      const generatedId =
        item.id ||
        `${item.studentId || item.rollNumber || 'att'}-${item.date || Date.now()}`;
      const saved = await upsertByKey(AttendanceModel, 'id', { ...item, id: generatedId });
      savedList.push(saved);
    }
    res.json(Array.isArray(req.body) ? savedList : savedList[0]);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save attendance') });
  }
});

// Routine API
app.get('/api/routines', async (req, res) => {
  try {
    const list = await RoutineModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch routines') });
  }
});

app.post('/api/routines', async (req, res) => {
  try {
    const saved = await upsertByKey(RoutineModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save routine') });
  }
});

// Study Materials API
app.get('/api/materials', async (req, res) => {
  try {
    const list = await MaterialModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch materials') });
  }
});

app.post('/api/materials', async (req, res) => {
  try {
    const saved = await upsertByKey(MaterialModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save material') });
  }
});

app.delete('/api/materials/:id', async (req, res) => {
  try {
    const deleted = await MaterialModel.findOneAndDelete({ id: req.params.id }).lean();
    res.json({ success: true, deleted });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to delete material') });
  }
});

// Leave Requests API
app.get('/api/leaves', async (req, res) => {
  try {
    const list = await LeaveModel.find({}).lean();
    res.json(list);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch leaves') });
  }
});

app.post('/api/leaves', async (req, res) => {
  try {
    const saved = await upsertByKey(LeaveModel, 'id', req.body);
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save leave') });
  }
});

// System Settings API
app.get('/api/settings', async (req, res) => {
  try {
    const doc = await SettingsModel.findOne({ key: 'global' }).lean();
    res.json(doc || {});
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to fetch settings') });
  }
});

app.post('/api/settings', async (req, res) => {
  try {
    const saved = await upsertByKey(SettingsModel, 'key', {
      ...req.body,
      key: 'global',
    });
    res.json(saved);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error, 'Failed to save settings') });
  }
});

// Database Auto-seeder
async function seedDatabaseIfEmpty() {
  try {
    const existingUsers = await UserModel.find({}).lean();
    if (existingUsers.length === 0) {
      console.log('Seeding initial data into MongoDB database...');

      const initialUsers = [
        {
          uid: 'u-adm-demo',
          name: 'সুপার অ্যাডমিনিস্ট্রেটর (Master Admin)',
          email: 'admin@campus.edu',
          password: 'admin',
          role: 'ADMIN',
          identifier: 'admin@campus.edu',
          department: 'সিস্টেম প্রশাসন (IT & Control)',
          designation: 'Master System Administrator & Controller',
          phone: '+880 1711-000000',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&fit=crop&q=80',
          status: 'ACTIVE',
        },
        {
          uid: 'u-pri-demo',
          name: 'প্রোকৌশলী আবুল কালাম আজাদ',
          email: 'principal@campus.edu',
          password: 'principal',
          role: 'PRINCIPAL',
          identifier: 'principal@campus.edu',
          department: 'প্রশাসন (Administration)',
          designation: 'অধ্যক্ষ ও প্রধান নির্বাহী (Principal)',
          phone: '+880 1712-345678',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&fit=crop&q=80',
          status: 'ACTIVE',
        },
        {
          uid: 'u-hod-demo',
          name: 'এ.এস.এম. আশরাফুল হক',
          email: 'hod@campus.edu',
          password: 'hod',
          role: 'HOD',
          identifier: 'hod@campus.edu',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
          designation: 'বিভাগীয় প্রধান (HOD - CST)',
          phone: '+880 1713-987654',
          avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&fit=crop&q=80',
          status: 'ACTIVE',
        },
        {
          uid: 'u-tch-demo',
          name: 'মোঃ রফিকুল ইসলাম',
          email: 'teacher@campus.edu',
          password: 'teacher',
          role: 'TEACHER',
          identifier: 'teacher@campus.edu',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি (১ম শিফট)',
          designation: 'সহকারী অধ্যাপক (Senior Lecturer)',
          phone: '+880 1714-556677',
          avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&fit=crop&q=80',
          status: 'ACTIVE',
        },
        {
          uid: 'u-std-demo',
          name: 'মোঃ মেহেদী হাসান',
          email: 'student@campus.edu',
          password: 'student',
          role: 'STUDENT',
          identifier: 'CST-2026-01',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
          semester: '৬ষ্ট সেমিস্টার',
          phone: '+880 1819-112233',
          avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&fit=crop&q=80',
          status: 'ACTIVE',
        },
      ];

      for (const u of initialUsers) {
        await upsertByKey(UserModel, 'uid', u);
      }
    }

    const existingTeachers = await TeacherModel.find({}).lean();
    if (existingTeachers.length === 0) {
      const initialTeachers = [
        {
          id: 'tch-pri-main',
          userId: 'u-pri-demo',
          name: 'প্রোকৌশলী আবুল কালাম আজাদ',
          email: 'principal@campus.edu',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&fit=crop&q=80',
          designation: 'উপাধ্যক্ষ ও অধ্যক্ষ (অ.দা.)',
          department: 'প্রশাসন (Administration)',
          faculty: 'প্রশাসন',
          shift: 'সাধারণ',
          bcsBatch: '৩৮',
          phone: '+880 1712-345678',
          mobilePhone: '+880 1712-345678',
          officePhone: '+880 2-987654',
          officeRoom: 'অধ্যক্ষ কার্যালয় (প্রশাসনিক ভবন - ১০১)',
          qualification: 'Ph.D in Engineering, M.Sc (First Class), বিসিএস (কারিগরি শিক্ষা)',
          experienceYears: 24,
          biography: 'অধ্যক্ষ ও প্রধান নির্বাহী কর্মকর্তা। প্রাতিষ্ঠানিক নীতি, একাডেমিক উৎকর্ষ, সার্বিক শৃঙ্খলা ও পরীক্ষার ফলাফল অনুমোদন করেন।',
          officeHours: 'রবিবার - বৃহস্পতিবার: ০৯:০০ AM - ০৫:০০ PM',
          subjects: JSON.stringify(['Engineering Ethics', 'Research Methodology']),
          isPrincipal: true,
          isHOD: false,
          isAdmin: false,
          speechText: 'আমাদের লক্ষ্য প্রতিটি শিক্ষার্থীকে সৎ, নিষ্ঠাবান এবং আধুনিক প্রযুক্তি জ্ঞানসম্পন্ন দক্ষ মানবসম্পদে রূপান্তরিত করা।',
        },
        {
          id: 'tch-hod-main',
          userId: 'u-hod-demo',
          name: 'বাবুল কুমার ভট্রাচার্জ',
          email: 'hod@campus.edu',
          avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&fit=crop&q=80',
          designation: 'চিফ ইনস্ট্রাক্টর ও বিভাগীয় প্রধান (CST)',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি (১ম শিফট)',
          faculty: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
          shift: '১ম শিফট',
          bcsBatch: '৪২',
          phone: '+880 1713-987654',
          mobilePhone: '+880 1713-987654',
          officePhone: '+880 2-987655',
          officeRoom: 'বিভাগীয় প্রধান কার্যালয় (কম্পিউটার ভবন)',
          qualification: 'Ph.D & M.Sc in Computer Science & Engineering',
          experienceYears: 16,
          biography: 'বিভাগীয় শিক্ষা কার্যক্রম, ল্যাব ও ক্লাস রুটিনের তত্ত্বাবধায়ক ও কারিগরি শিক্ষা বিশেষজ্ঞ।',
          officeHours: 'রবিবার - বৃহস্পতিবার: ০৯:০০ AM - ০৪:০০ PM',
          subjects: JSON.stringify(['Microprocessor & Interfacing', 'Data Structures', 'Database Systems']),
          isPrincipal: false,
          isHOD: true,
          isAdmin: false,
        },
        {
          id: 'tch-001',
          userId: 'u-tch-demo',
          name: 'মোঃ রফিকুল ইসলাম',
          email: 'teacher@campus.edu',
          avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&fit=crop&q=80',
          designation: 'সহকারী অধ্যাপক ও সিনিয়র লেকচারার',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি (১ম শিফট)',
          faculty: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
          shift: '১ম শিফট',
          bcsBatch: '৪৩',
          phone: '+880 1714-556677',
          mobilePhone: '+880 1714-556677',
          officeRoom: 'কক্ষ নং ২০৪ (একাডেমিক ভবন)',
          qualification: 'M.Sc. in Computer Science, B.Sc. in CSE',
          experienceYears: 9,
          biography: 'ব্যবহারিক ও প্রজেক্ট-ভিত্তিক কারিগরি শিক্ষাদানে নিবেদিত প্রাণ শিক্ষক। পাইথন ও ডেটাস্ট্রাকচার বিশেষজ্ঞ।',
          officeHours: 'রবিবার - বৃহস্পতিবার: ০৯:০০ AM - ০৩:০০ PM',
          subjects: JSON.stringify(['Python Programming', 'Algorithms', 'Web Development']),
          isPrincipal: false,
          isHOD: false,
          isAdmin: false,
        },
        {
          id: 'tch-002',
          userId: 'u-tch-002',
          name: 'মোছাঃ ফারহানা আহমেদ',
          email: 'farhana.cse@campus.edu',
          avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&fit=crop&q=80',
          designation: 'জুনিয়র ইনস্ট্রাক্টর (টেক/কম্পিউটার)',
          department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি (২য় শিফট)',
          faculty: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
          shift: '২য় শিফট',
          phone: '+880 1715-667788',
          mobilePhone: '+880 1715-667788',
          officeRoom: 'কক্ষ নং ২০৫ (সফটওয়্যার ল্যাব)',
          qualification: 'B.Sc. in Computer Science & Engineering',
          experienceYears: 5,
          biography: 'সফটওয়্যার ইঞ্জিনিয়ারিং, ক্লাউড ও ডেটাবেজ ম্যানেজমেন্ট বিষয়ে শিক্ষকতা ও প্রজেক্ট গাইড।',
          officeHours: 'রবিবার - বৃহস্পতিবার: ০১:০০ PM - ০৬:০০ PM',
          subjects: JSON.stringify(['Database Management Systems', 'Software Engineering']),
          isPrincipal: false,
          isHOD: false,
          isAdmin: false,
        },
      ];

      for (const t of initialTeachers) {
        await upsertByKey(TeacherModel, 'id', t);
      }
    }

    const existingStudents = await StudentModel.find({}).lean();
    if (existingStudents.length === 0) {
      const initialStudent = {
        id: 'std-demo-1',
        userId: 'u-std-demo',
        name: 'MD. Mehedi Hasan',
        email: 'student@campus.edu',
        avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&fit=crop&q=80',
        rollNumber: 'CST-2026-01',
        registrationNumber: 'REG-2026-8842',
        department: 'কম্পিউটার সাইন্স এণ্ড টেকনোলজি',
        semester: '৪র্থ সেমিস্টার',
        section: 'A',
        session: '2024-2025',
        cgpa: '3.85',
        phone: '+880 1819-112233',
        address: 'কলেজ হোস্টেল, কক্ষ ২০২',
        guardianName: 'মোঃ লাজু মন্ডল',
        guardianPhone: '+880 1811-998877',
        bloodGroup: 'B+',
        attendancePercentage: '94%',
        pendingFees: 0,
      };
      await upsertByKey(StudentModel, 'id', initialStudent);
    }

    console.log('MongoDB database initialization checked and ready.');
  } catch (err) {
    console.error('Error during auto-seed:', err);
  }
}

async function startServer() {
  await connectMongo();
  await seedDatabaseIfEmpty();

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static('dist'));
    app.get('/{*splat}', (req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running at http://0.0.0.0:${PORT}`);
  });
}

startServer();