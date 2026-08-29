/**
 * مدرسة جمال عبد الناصر الثانوية
 * مدير البيانات والتخزين (Storage & Sync Manager)
 */

const STORAGE_KEYS = {
  STUDENTS: 'gamal_nasser_students_data_v1',
  CONFIG: 'gamal_nasser_config_v1',
  FIREBASE_CONFIG: 'gamal_nasser_firebase_config_v1',
  ADMIN_SESSION: 'gamal_nasser_admin_session_v1'
};

const StorageManager = {
  // تهيئة البيانات الأولية إذا لم تكن موجودة مسبقاً
  init() {
    if (!localStorage.getItem(STORAGE_KEYS.STUDENTS)) {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(INITIAL_STUDENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CONFIG)) {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(DEFAULT_CONFIG));
    } else {
      // دمج أي خصائص جديدة مثل اسم المسؤول ورقم هاتفه والسنة الدراسية
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG));
        const merged = { ...DEFAULT_CONFIG, ...saved };
        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(merged));
      } catch (e) {}
    }
  },

  // جلب كافة الطلاب
  getStudents() {
    this.init();
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS)) || [];
    } catch (e) {
      console.error("Error reading students:", e);
      return [];
    }
  },

  // حفظ مصفوفة الطلاب
  saveAllStudents(students) {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    this.syncToCloud(students);
  },

  // البحث عن طالب بالرقم القومي
  getStudentByNationalId(nationalId) {
    if (!nationalId) return null;
    const cleanId = String(nationalId).trim();
    const students = this.getStudents();
    return students.find(s => String(s.nationalId).trim() === cleanId) || null;
  },

  // تحديث بيانات طالب (عند استيفاء الطالب للنموذج)
  submitStudentData(nationalId, updatedData) {
    const students = this.getStudents();
    const index = students.findIndex(s => String(s.nationalId).trim() === String(nationalId).trim());
    
    if (index === -1) {
      return { success: false, message: 'الرقم القومي غير مسجل بالنظام!' };
    }

    const now = new Date();
    const formattedDate = now.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    students[index] = {
      ...students[index],
      ...updatedData,
      grade: 'الصف الثالث الثانوي',
      status: 'submitted',
      isLocked: true, // إقفال الحساب تلقائياً بعد التسجيل
      submittedAt: formattedDate
    };

    this.saveAllStudents(students);
    return { success: true, student: students[index] };
  },

  // إضافة طالب جديد مسبقاً بواسطة المسؤول
  addStudent(studentData) {
    const students = this.getStudents();
    const cleanId = String(studentData.nationalId).trim();

    if (students.some(s => String(s.nationalId).trim() === cleanId)) {
      return { success: false, message: 'الرقم القومي مسجل بالفعل لطالب آخر!' };
    }

    const newStudent = {
      nationalId: cleanId,
      name: studentData.name.trim(),
      studentCode: studentData.studentCode ? studentData.studentCode.trim() : `NASSER-${Math.floor(3000 + Math.random() * 999)}`,
      grade: 'الصف الثالث الثانوي',
      studySystem: studentData.studySystem || '',
      branch: studentData.branch || '',
      phone1: studentData.phone1 || '',
      phone2: studentData.phone2 || '',
      fatherJob: studentData.fatherJob || '',
      address: studentData.address || '',
      status: studentData.status || 'pending',
      isLocked: studentData.isLocked || false,
      submittedAt: studentData.submittedAt || ''
    };

    students.push(newStudent);
    this.saveAllStudents(students);
    return { success: true, student: newStudent };
  },

  // استيراد مجمع للطلاب
  bulkAddStudents(studentsList) {
    const currentStudents = this.getStudents();
    let addedCount = 0;
    let skippedCount = 0;

    studentsList.forEach(item => {
      if (!item.nationalId || !item.name) {
        skippedCount++;
        return;
      }
      const cleanId = String(item.nationalId).trim();
      const existingIndex = currentStudents.findIndex(s => String(s.nationalId).trim() === cleanId);

      if (existingIndex >= 0) {
        currentStudents[existingIndex].name = item.name.trim() || currentStudents[existingIndex].name;
        if (item.studentCode) currentStudents[existingIndex].studentCode = item.studentCode.trim();
        currentStudents[existingIndex].grade = 'الصف الثالث الثانوي';
      } else {
        currentStudents.push({
          nationalId: cleanId,
          name: item.name.trim(),
          studentCode: item.studentCode ? item.studentCode.trim() : `NASSER-${Math.floor(3000 + Math.random() * 999)}`,
          grade: 'الصف الثالث الثانوي',
          studySystem: item.studySystem || '',
          branch: item.branch || '',
          phone1: item.phone1 || '',
          phone2: item.phone2 || '',
          fatherJob: item.fatherJob || '',
          address: item.address || '',
          status: 'pending',
          isLocked: false,
          submittedAt: ''
        });
        addedCount++;
      }
    });

    this.saveAllStudents(currentStudents);
    return { success: true, addedCount, skippedCount, total: currentStudents.length };
  },

  // تبديل إذن القفل والتعديل لطالب
  toggleStudentLock(nationalId, allowEdit) {
    const students = this.getStudents();
    const index = students.findIndex(s => String(s.nationalId).trim() === String(nationalId).trim());
    if (index === -1) return false;

    students[index].isLocked = !allowEdit;
    if (allowEdit) {
      students[index].status = 'pending';
    }
    this.saveAllStudents(students);
    return true;
  },

  // تعديل بيانات طالب كاملة من لوحة الإدارة
  updateStudentByAdmin(nationalId, updatedData) {
    const students = this.getStudents();
    const index = students.findIndex(s => String(s.nationalId).trim() === String(nationalId).trim());
    if (index === -1) return false;

    students[index] = {
      ...students[index],
      ...updatedData,
      grade: 'الصف الثالث الثانوي'
    };
    this.saveAllStudents(students);
    return true;
  },

  // حذف طالب
  deleteStudent(nationalId) {
    const students = this.getStudents();
    const filtered = students.filter(s => String(s.nationalId).trim() !== String(nationalId).trim());
    if (filtered.length !== students.length) {
      this.saveAllStudents(filtered);
      return true;
    }
    return false;
  },

  // إعدادات النظام
  getConfig() {
    this.init();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG));
      return { ...DEFAULT_CONFIG, ...saved };
    } catch(e) {
      return DEFAULT_CONFIG;
    }
  },

  saveConfig(newConfig) {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
  },

  // تصدير نسخة احتياطية JSON
  exportBackupJSON() {
    const data = {
      school: this.getConfig().schoolName,
      academicYear: this.getConfig().academicYear,
      adminName: this.getConfig().adminName,
      adminPhone: this.getConfig().adminPhone,
      exportedAt: new Date().toISOString(),
      students: this.getStudents()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `بيانات_طلاب_مدرسة_جمال_عبد_الناصر_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // استعادة نسخة احتياطية
  importBackupJSON(jsonData) {
    try {
      const parsed = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
      if (parsed.academicYear) {
        const config = this.getConfig();
        config.academicYear = parsed.academicYear || config.academicYear;
        config.adminName = parsed.adminName || config.adminName;
        config.adminPhone = parsed.adminPhone || config.adminPhone;
        this.saveConfig(config);
      }
      if (Array.isArray(parsed.students)) {
        this.saveAllStudents(parsed.students);
        return { success: true, count: parsed.students.length };
      } else if (Array.isArray(parsed)) {
        this.saveAllStudents(parsed);
        return { success: true, count: parsed.length };
      }
      return { success: false, message: 'صيغة الملف غير صحيحة' };
    } catch(e) {
      return { success: false, message: e.message };
    }
  },

  // مزامنة سحابية (Firebase)
  getFirebaseConfig() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.FIREBASE_CONFIG)) || null;
    } catch (e) {
      return null;
    }
  },

  saveFirebaseConfig(config) {
    if (!config) {
      localStorage.removeItem(STORAGE_KEYS.FIREBASE_CONFIG);
    } else {
      localStorage.setItem(STORAGE_KEYS.FIREBASE_CONFIG, JSON.stringify(config));
    }
  },

  syncToCloud(students) {
    const fb = this.getFirebaseConfig();
    if (!fb || !fb.databaseURL) return;

    try {
      const url = `${fb.databaseURL.replace(/\/$/, '')}/students.json?auth=${fb.secretKey || ''}`;
      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(students)
      }).catch(err => console.log('Cloud sync status:', err));
    } catch (e) {
      console.log('Cloud sync skipped:', e);
    }
  }
};

StorageManager.init();
