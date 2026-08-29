/**
 * مدرسة جمال عبد الناصر الثانوية
 * لوحة تحكم ومتابعة المسؤول والإدارة - الصف الثالث الثانوي
 */

let isLoggedIn = false;

// التحقق من الجلسة الحالية عند التحميل
document.addEventListener('DOMContentLoaded', () => {
  StorageManager.init();
  checkAdminSession();
});

function checkAdminSession() {
  const session = sessionStorage.getItem(STORAGE_KEYS.ADMIN_SESSION);
  if (session === 'true') {
    showDashboard();
  } else {
    showLoginForm();
  }
}

function showLoginForm() {
  isLoggedIn = false;
  document.getElementById('adminLoginSection').style.display = 'block';
  document.getElementById('adminDashboardSection').style.display = 'none';
  document.getElementById('navLogoutItem').style.display = 'none';
}

function showDashboard() {
  isLoggedIn = true;
  document.getElementById('adminLoginSection').style.display = 'none';
  document.getElementById('adminDashboardSection').style.display = 'block';
  document.getElementById('navLogoutItem').style.display = 'block';

  // تحديث النصوص والإعدادات والإحصائيات
  loadSchoolSettings();
  updateDashboardStats();
  renderStudentsTable();
  loadFirebaseSettings();
}

// تحميل بيانات المدرسة والمسؤول والسنة الدراسية
function loadSchoolSettings() {
  const config = StorageManager.getConfig();

  // تحديث نصوص الواجهة
  const headerYear = document.getElementById('headerAcademicYear');
  if (headerYear) headerYear.textContent = config.academicYear || '2024 / 2025';

  const dashYear = document.getElementById('dashAcademicYear');
  if (dashYear) dashYear.textContent = config.academicYear || '2024 / 2025';

  const dashAdmin = document.getElementById('dashAdminName');
  if (dashAdmin) dashAdmin.textContent = config.adminName || 'مسؤول الكنترول';

  document.querySelectorAll('.printAcademicYear').forEach(el => el.textContent = config.academicYear || '2024 / 2025');
  document.querySelectorAll('.footerYear').forEach(el => el.textContent = config.academicYear || '2024 / 2025');
  document.querySelectorAll('.footerAdminName').forEach(el => el.textContent = config.adminName || '');
  document.querySelectorAll('.footerAdminPhone').forEach(el => el.textContent = config.adminPhone || '');

  // تعبئة حقول الإعدادات
  const inputYear = document.getElementById('settingAcademicYear');
  if (inputYear) inputYear.value = config.academicYear || '2024 / 2025';

  const inputName = document.getElementById('settingAdminName');
  if (inputName) inputName.value = config.adminName || '';

  const inputPhone = document.getElementById('settingAdminPhone');
  if (inputPhone) inputPhone.value = config.adminPhone || '';
}

// حفظ بيانات السنة الدراسية واسم ورقم المسؤول
function handleSaveSchoolSettings() {
  const academicYear = document.getElementById('settingAcademicYear').value.trim();
  const adminName = document.getElementById('settingAdminName').value.trim();
  const adminPhone = document.getElementById('settingAdminPhone').value.trim();

  if (!academicYear || !adminName || !adminPhone) {
    alert('يرجى ملء كافة حقول السنة الدراسية واسم ورقم المسؤول.');
    return;
  }

  const config = StorageManager.getConfig();
  config.academicYear = academicYear;
  config.adminName = adminName;
  config.adminPhone = adminPhone;
  StorageManager.saveConfig(config);

  loadSchoolSettings();
  alert('تم حفظ وتحديث بيانات السنة الدراسية والمسؤول بنجاح، وستظهر في كافة الإيصالات والتقارير.');
}

// تسجيل دخول المسؤول
function handleAdminLogin() {
  const pinInput = document.getElementById('adminPinInput');
  const enteredPin = pinInput ? pinInput.value.trim() : '';
  const alertBox = document.getElementById('adminLoginAlert');
  const config = StorageManager.getConfig();

  if (enteredPin === config.adminPin) {
    sessionStorage.setItem(STORAGE_KEYS.ADMIN_SESSION, 'true');
    alertBox.style.display = 'none';
    if (pinInput) pinInput.value = '';
    showDashboard();
  } else {
    alertBox.className = 'alert alert-danger';
    alertBox.innerHTML = '<i class="fa-solid fa-triangle-exclamation alert-icon"></i> كلمة المرور غير صحيحة، يرجى المحاولة مرة أخرى.';
    alertBox.style.display = 'flex';
  }
}

// تسجيل خروج المسؤول
function handleAdminLogout() {
  sessionStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
  showLoginForm();
}

// تغيير تبويبات لوحة التحكم
function switchAdminTab(tabId, element) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

  element.classList.add('active');
  const target = document.getElementById(tabId);
  if (target) target.classList.add('active');
}

// تحديث الإحصائيات السريعة
function updateDashboardStats() {
  const students = StorageManager.getStudents();
  
  const total = students.length;
  const submitted = students.filter(s => s.status === 'submitted').length;
  const pending = total - submitted;
  const science = students.filter(s => s.branch === 'علمي علوم').length;
  const math = students.filter(s => s.branch === 'علمي رياضة').length;
  const literature = students.filter(s => s.branch === 'أدبي').length;
  const regular = students.filter(s => s.studySystem === 'منتظم').length;
  const services = students.filter(s => s.studySystem === 'خدمات').length;

  document.getElementById('statTotalStudents').textContent = total;
  document.getElementById('statSubmittedStudents').textContent = submitted;
  document.getElementById('statPendingStudents').textContent = pending;
  document.getElementById('statScienceStudents').textContent = science;
  document.getElementById('statMathStudents').textContent = math;
  document.getElementById('statLiteratureStudents').textContent = literature;
  document.getElementById('statRegularStudents').textContent = regular;
  document.getElementById('statServicesStudents').textContent = services;
}

// رسم جدول الطلاب مع التصفية والبحث والتلوين
function renderStudentsTable() {
  const students = StorageManager.getStudents();
  const tbody = document.getElementById('studentsTableBody');
  const noResults = document.getElementById('noResultsAlert');
  if (!tbody) return;

  const searchQuery = document.getElementById('filterSearch')?.value.trim().toLowerCase() || '';
  const filterBranch = document.getElementById('filterBranch')?.value || 'all';
  const filterSystem = document.getElementById('filterSystem')?.value || 'all';
  const filterStatus = document.getElementById('filterStatus')?.value || 'all';

  const filtered = students.filter(s => {
    const matchSearch = !searchQuery || 
      (s.name && s.name.toLowerCase().includes(searchQuery)) ||
      (s.nationalId && s.nationalId.includes(searchQuery)) ||
      (s.studentCode && s.studentCode.toLowerCase().includes(searchQuery)) ||
      (s.phone1 && s.phone1.includes(searchQuery)) ||
      (s.phone2 && s.phone2.includes(searchQuery));

    const matchBranch = filterBranch === 'all' || s.branch === filterBranch;
    const matchSystem = filterSystem === 'all' || s.studySystem === filterSystem;
    const matchStatus = filterStatus === 'all' || s.status === filterStatus;

    return matchSearch && matchBranch && matchSystem && matchStatus;
  });

  tbody.innerHTML = '';

  if (filtered.length === 0) {
    noResults.style.display = 'block';
    return;
  } else {
    noResults.style.display = 'none';
  }

  filtered.forEach((student, idx) => {
    const tr = document.createElement('tr');
    
    // تلوين الصف
    const isSubmitted = student.status === 'submitted';
    tr.className = isSubmitted ? 'row-submitted' : 'row-pending';
    
    // وسم حالة الطالب
    let statusBadge = '';
    if (isSubmitted) {
      statusBadge = `<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> تم الاستيفاء</span>`;
    } else {
      statusBadge = `<span class="badge badge-warning"><i class="fa-solid fa-hourglass-start"></i> بانتظار التسجيل</span>`;
    }

    // وسم الشعبة
    let branchBadge = '';
    if (student.branch === 'علمي علوم') {
      branchBadge = `<span class="badge badge-science"><i class="fa-solid fa-dna"></i> علمي علوم</span>`;
    } else if (student.branch === 'علمي رياضة') {
      branchBadge = `<span class="badge badge-math"><i class="fa-solid fa-calculator"></i> علمي رياضة</span>`;
    } else if (student.branch === 'أدبي') {
      branchBadge = `<span class="badge badge-lit"><i class="fa-solid fa-book-open"></i> أدبي</span>`;
    } else {
      branchBadge = `<span style="color: var(--text-muted); font-size: 0.8rem;">---</span>`;
    }

    // وسم نظام القيد
    let systemBadge = '';
    if (student.studySystem === 'خدمات') {
      systemBadge = `<span class="badge badge-services">خدمات</span>`;
    } else if (student.studySystem === 'منتظم') {
      systemBadge = `<span class="badge badge-regular">منتظم</span>`;
    } else {
      systemBadge = `<span style="color: var(--text-muted); font-size: 0.8rem;">---</span>`;
    }

    // زر إذن التعديل
    let permissionBtn = '';
    if (student.isLocked || isSubmitted) {
      permissionBtn = `
        <button type="button" class="btn btn-sm btn-outline" style="color: var(--accent); border-color: var(--accent); padding: 0.2rem 0.45rem; font-size: 0.75rem;" title="فتح إذن تعديل البيانات للطالب" onclick="handleUnlockStudent('${student.nationalId}', true)">
          <i class="fa-solid fa-lock-open"></i> إذن تعديل
        </button>
      `;
    } else {
      permissionBtn = `
        <button type="button" class="btn btn-sm btn-outline" style="color: var(--success); border-color: var(--success); padding: 0.2rem 0.45rem; font-size: 0.75rem;" title="إعادة قفل الحساب" onclick="handleUnlockStudent('${student.nationalId}', false)">
          <i class="fa-solid fa-lock"></i> قفل
        </button>
      `;
    }

    tr.innerHTML = `
      <td style="font-weight: 700; color: var(--text-muted);">${idx + 1}</td>
      <td><strong style="font-family: monospace; color: var(--primary);">${student.studentCode || '---'}</strong></td>
      <td><strong>${student.name}</strong></td>
      <td style="font-family: monospace; letter-spacing: 0.3px;">${student.nationalId}</td>
      <td>${systemBadge}</td>
      <td>${branchBadge}</td>
      <td style="direction: ltr; text-align: right;">${student.phone1 || '---'}</td>
      <td style="direction: ltr; text-align: right;">${student.phone2 || '---'}</td>
      <td>${student.fatherJob || '---'}</td>
      <td style="max-width: 140px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${student.address || ''}">${student.address || '---'}</td>
      <td>${statusBadge}</td>
      <td class="no-print" style="text-align: center;">
        <div style="display: flex; gap: 0.25rem; justify-content: center; align-items: center;">
          ${permissionBtn}
          <button type="button" class="btn btn-sm btn-primary" style="padding: 0.25rem 0.45rem; font-size: 0.75rem;" title="تعديل بيانات الطالب" onclick="openEditModal('${student.nationalId}')">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button type="button" class="btn btn-sm btn-danger" style="padding: 0.25rem 0.45rem; font-size: 0.75rem;" title="حذف الطالب" onclick="handleDeleteStudent('${student.nationalId}', '${student.name}')">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// إعادة ضبط الفلاتر
function resetFilters() {
  document.getElementById('filterSearch').value = '';
  document.getElementById('filterBranch').value = 'all';
  document.getElementById('filterSystem').value = 'all';
  document.getElementById('filterStatus').value = 'all';
  renderStudentsTable();
}

// فتح / قفل إذن التعديل للطالب
function handleUnlockStudent(nationalId, allowEdit) {
  const success = StorageManager.toggleStudentLock(nationalId, allowEdit);
  if (success) {
    updateDashboardStats();
    renderStudentsTable();
    if (allowEdit) {
      alert('تم منح إذن التعديل للطالب بنجاح. يستطيع الطالب الآن الدخول برقمة القومي وتعديل بياناته.');
    } else {
      alert('تم إقفال حساب الطالب بنجاح.');
    }
  }
}

// إضافة طالب منفرد
function handleAddSingleStudent() {
  const nationalId = document.getElementById('addNationalId').value.trim();
  const name = document.getElementById('addName').value.trim();
  const studentCode = document.getElementById('addStudentCode').value.trim();
  const grade = "الصف الثالث الثانوي";
  const studySystem = document.getElementById('addStudySystem').value;
  const branch = document.getElementById('addBranch').value;

  if (!/^\d{14}$/.test(nationalId)) {
    alert('الرقم القومي يجب أن يتكون من 14 رقماً بالإنجليزية.');
    return;
  }

  const result = StorageManager.addStudent({
    nationalId,
    name,
    studentCode,
    grade,
    studySystem,
    branch
  });

  if (result.success) {
    alert('تم إدراج الطالب بنجاح في قاعدة البيانات.');
    document.getElementById('addStudentForm').reset();
    updateDashboardStats();
    renderStudentsTable();
    switchAdminTab('tabStudentsList', document.querySelector('.tab-btn:first-child'));
  } else {
    alert(result.message);
  }
}

// حذف طالب
function handleDeleteStudent(nationalId, name) {
  if (confirm(`هل أنت متأكد من حذف بيانات الطالب (${name}) من النظام؟`)) {
    const success = StorageManager.deleteStudent(nationalId);
    if (success) {
      updateDashboardStats();
      renderStudentsTable();
    }
  }
}

// فتح نافذة التعديل
function openEditModal(nationalId) {
  const student = StorageManager.getStudentByNationalId(nationalId);
  if (!student) return;

  document.getElementById('editOriginalNationalId').value = student.nationalId;
  document.getElementById('editName').value = student.name || '';
  document.getElementById('editNationalId').value = student.nationalId || '';
  document.getElementById('editStudentCode').value = student.studentCode || '';
  document.getElementById('editStudySystem').value = student.studySystem || 'منتظم';
  document.getElementById('editBranch').value = student.branch || 'علمي علوم';
  document.getElementById('editPhone1').value = student.phone1 || '';
  document.getElementById('editPhone2').value = student.phone2 || '';
  document.getElementById('editFatherJob').value = student.fatherJob || '';
  document.getElementById('editAddress').value = student.address || '';

  document.getElementById('editStudentModal').classList.add('active');
}

function closeEditModal() {
  document.getElementById('editStudentModal').classList.remove('active');
}

// حفظ التعديلات من نافذة المودال
function handleSaveEditStudent() {
  const origNationalId = document.getElementById('editOriginalNationalId').value;
  const name = document.getElementById('editName').value.trim();
  const nationalId = document.getElementById('editNationalId').value.trim();
  const studentCode = document.getElementById('editStudentCode').value.trim();
  const grade = "الصف الثالث الثانوي";
  const studySystem = document.getElementById('editStudySystem').value;
  const branch = document.getElementById('editBranch').value;
  const phone1 = document.getElementById('editPhone1').value.trim();
  const phone2 = document.getElementById('editPhone2').value.trim();
  const fatherJob = document.getElementById('editFatherJob').value.trim();
  const address = document.getElementById('editAddress').value.trim();

  if (!/^\d{14}$/.test(nationalId)) {
    alert('الرقم القومي يجب أن يتكون من 14 رقماً.');
    return;
  }

  const updatedData = {
    name,
    nationalId,
    studentCode,
    grade,
    studySystem,
    branch,
    phone1,
    phone2,
    fatherJob,
    address
  };

  StorageManager.updateStudentByAdmin(origNationalId, updatedData);
  closeEditModal();
  updateDashboardStats();
  renderStudentsTable();
  alert('تم تحديث بيانات الطالب بنجاح.');
}

// تصدير البيانات إلى ملف Excel XLSX
function exportDataToExcel() {
  const students = StorageManager.getStudents();
  if (!students || students.length === 0) {
    alert('لا توجد بيانات طلاب لتصديرها.');
    return;
  }

  const config = StorageManager.getConfig();

  const exportData = students.map((s, idx) => ({
    'م': idx + 1,
    'كود الطالب': s.studentCode || '',
    'اسم الطالب رباعي': s.name || '',
    'الرقم القومي (14 رقم)': s.nationalId || '',
    'الصف الدراسي': 'الصف الثالث الثانوي',
    'العام الدراسي': config.academicYear || '2024 / 2025',
    'نظام القيد': s.studySystem || '',
    'الشعبة': s.branch || '',
    'رقم الهاتف الأساسي': s.phone1 || '',
    'رقم الهاتف البديل': s.phone2 || '',
    'مهنة ولي الأمر': s.fatherJob || '',
    'محل الإقامة والعنوان': s.address || '',
    'حالة الاستمارة': s.status === 'submitted' ? 'تم الاستيفاء' : 'بانتظار التسجيل',
    'تاريخ وتوقيت التسجيل': s.submittedAt || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 15 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 32 },
    { wch: 16 },
    { wch: 22 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'بيانات الصف الثالث الثانوي');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `بيانات_طلاب_الثالث_الثانوي_جمال_عبد_الناصر_${today}.xlsx`);
}

// تحميل نموذج إكسيل فارغ للاستيراد
function downloadSampleExcelTemplate() {
  const sampleData = [
    {
      'الاسم': 'أحمد محمد علي',
      'الرقم القومي': '30501011234567',
      'كود الطالب': 'NASSER-301',
      'نظام القيد': 'منتظم',
      'الشعبة': 'علمي علوم'
    },
    {
      'الاسم': 'خالد إبراهيم محمود',
      'الرقم القومي': '30502022345678',
      'كود الطالب': 'NASSER-302',
      'نظام القيد': 'خدمات',
      'الشعبة': 'علمي رياضة'
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'نموذج إدراج طلاب 3 ثانوي');
  XLSX.writeFile(workbook, 'نموذج_إدراج_طلاب_الثالث_الثانوي.xlsx');
}

// قراءة ورفع ملف إكسيل
function handleExcelFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (!jsonData || jsonData.length === 0) {
        alert('الملف فارغ أو لا يحتوي على بيانات صالحة.');
        return;
      }

      const parsedStudents = jsonData.map(row => {
        const name = row['الاسم'] || row['اسم الطالب'] || row['اسم الطالب رباعي'] || row['Name'] || row['name'] || '';
        const nationalId = String(row['الرقم القومي'] || row['الرقم_القومي'] || row['NationalId'] || row['nationalId'] || row['ID'] || '').trim();
        const studentCode = String(row['كود الطالب'] || row['كود_الطالب'] || row['الكود'] || row['Code'] || '').trim();
        const grade = 'الصف الثالث الثانوي';
        const studySystem = row['نظام القيد'] || row['القيد'] || '';
        const branch = row['الشعبة'] || '';

        return {
          name,
          nationalId,
          studentCode,
          grade,
          studySystem,
          branch
        };
      }).filter(s => s.name && s.nationalId);

      if (parsedStudents.length === 0) {
        alert('لم يتم العثور على أعمدة صالحة تحتوي على (الاسم) و(الرقم القومي) في الملف.');
        return;
      }

      const result = StorageManager.bulkAddStudents(parsedStudents);
      showImportAlert(`تم استيراد وإدراج <strong>${result.addedCount}</strong> طالب بنجاح (إجمالي الطلاب: ${result.total}).`, true);
      updateDashboardStats();
      renderStudentsTable();
      event.target.value = '';
    } catch(err) {
      console.error(err);
      alert('حدث خطأ أثناء قراءة ملف الإكسيل: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

// استيراد من اللصق النصي
function handleBulkTextImport() {
  const textarea = document.getElementById('bulkTextarea');
  const text = textarea ? textarea.value.trim() : '';

  if (!text) {
    alert('يرجى كتابة أو لصق أسطر الطلاب أولاً.');
    return;
  }

  const lines = text.split('\n');
  const parsedStudents = [];

  lines.forEach(line => {
    const parts = line.split(',').map(p => p.trim());
    if (parts.length >= 2) {
      const name = parts[0];
      const nationalId = parts[1];
      const studentCode = parts[2] || '';
      const grade = 'الصف الثالث الثانوي';

      if (name && nationalId) {
        parsedStudents.push({ name, nationalId, studentCode, grade });
      }
    }
  });

  if (parsedStudents.length === 0) {
    alert('لم يتم التعرف على أي أسطر صالحة.');
    return;
  }

  const result = StorageManager.bulkAddStudents(parsedStudents);
  showImportAlert(`تم استيراد <strong>${result.addedCount}</strong> طالب بنجاح من النص المدخل.`, true);
  textarea.value = '';
  updateDashboardStats();
  renderStudentsTable();
}

function showImportAlert(msg, isSuccess) {
  const alertBox = document.getElementById('importResultAlert');
  if (!alertBox) return;
  alertBox.className = `alert ${isSuccess ? 'alert-success' : 'alert-danger'}`;
  alertBox.innerHTML = `<i class="fa-solid ${isSuccess ? 'fa-check' : 'fa-xmark'} alert-icon"></i> <div>${msg}</div>`;
  alertBox.style.display = 'flex';
}

// طباعة التقرير الكشفي
function printFilteredReport() {
  document.getElementById('printHeaderArea').style.display = 'block';
  window.print();
  setTimeout(() => {
    document.getElementById('printHeaderArea').style.display = 'none';
  }, 1000);
}

// تغيير كلمة مرور المشرف
function handleChangeAdminPin() {
  const newPin = document.getElementById('newAdminPin').value.trim();
  if (!newPin || newPin.length < 4) {
    alert('يرجى إدخال كلمة مرور مكونة من 4 خانات على الأقل.');
    return;
  }

  const config = StorageManager.getConfig();
  config.adminPin = newPin;
  StorageManager.saveConfig(config);
  document.getElementById('newAdminPin').value = '';
  alert('تم تحديث كلمة مرور المشرف بنجاح.');
}

// استعادة النسخة الاحتياطية
function handleRestoreBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const result = StorageManager.importBackupJSON(e.target.result);
    if (result.success) {
      alert(`تم استعادة النسخة الاحتياطية بنجاح (${result.count} طالب).`);
      loadSchoolSettings();
      updateDashboardStats();
      renderStudentsTable();
    } else {
      alert('فشلت الاستعادة: ' + result.message);
    }
  };
  reader.readAsText(file);
}

// إعدادات Firebase
function loadFirebaseSettings() {
  const fb = StorageManager.getFirebaseConfig();
  if (fb && fb.databaseURL) {
    document.getElementById('firebaseUrlInput').value = fb.databaseURL;
  }
}

function handleSaveFirebaseConfig() {
  const url = document.getElementById('firebaseUrlInput').value.trim();
  if (!url) {
    StorageManager.saveFirebaseConfig(null);
    alert('تم إيقاف المزامنة السحابية.');
    return;
  }
  StorageManager.saveFirebaseConfig({ databaseURL: url });
  alert('تم حفظ إعدادات الربط السحابي ومزامنة البيانات مع Firebase بنجاح!');
  StorageManager.syncToCloud(StorageManager.getStudents());
}

// إعادة ضبط المصنع
function handleClearAllData() {
  if (confirm('تحذير: هل أنت متأكد من استعادة البيانات الافتراضية الأولية؟')) {
    localStorage.removeItem(STORAGE_KEYS.STUDENTS);
    localStorage.removeItem(STORAGE_KEYS.CONFIG);
    StorageManager.init();
    loadSchoolSettings();
    updateDashboardStats();
    renderStudentsTable();
    alert('تمت استعادة البيانات الأولية بنجاح.');
  }
}
