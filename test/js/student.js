/**
 * مدرسة جمال عبد الناصر الثانوية
 * معالج بوابة الطلاب (الصف الثالث الثانوي)
 */

let currentStudent = null;

// تحميل إعدادات السنة الدراسية وبيانات المسؤول عند التحميل
document.addEventListener('DOMContentLoaded', () => {
  StorageManager.init();
  loadStudentPortalSettings();
});

function loadStudentPortalSettings() {
  const config = StorageManager.getConfig();

  const headerYear = document.getElementById('headerAcademicYear');
  if (headerYear) headerYear.textContent = config.academicYear || '2024 / 2025';

  const loginYear = document.getElementById('loginAcademicYear');
  if (loginYear) loginYear.textContent = config.academicYear || '2024 / 2025';

  const receiptYear = document.getElementById('receiptAcademicYear');
  if (receiptYear) receiptYear.textContent = config.academicYear || '2024 / 2025';

  const textYears = document.querySelectorAll('.textAcademicYear');
  textYears.forEach(el => el.textContent = config.academicYear || '2024 / 2025');

  const footerYears = document.querySelectorAll('.footerYear');
  footerYears.forEach(el => el.textContent = config.academicYear || '2024 / 2025');

  // بيانات المسؤول للتواصل
  const adminNameContact = document.getElementById('displayAdminNameContact');
  if (adminNameContact) adminNameContact.textContent = config.adminName || 'مسؤول الكنترول وشؤون الطلاب';

  const receiptAdmin = document.getElementById('receiptAdminName');
  if (receiptAdmin) receiptAdmin.textContent = config.adminName || '';

  const receiptPhone = document.getElementById('receiptAdminPhone');
  if (receiptPhone) receiptPhone.textContent = config.adminPhone || '';

  document.querySelectorAll('.footerAdminName').forEach(el => el.textContent = config.adminName || '');
  document.querySelectorAll('.footerAdminPhone').forEach(el => el.textContent = config.adminPhone || '');

  // روابط الاتصال والواتساب المباشر للهاتف
  const callBtn = document.getElementById('callAdminBtn');
  if (callBtn && config.adminPhone) {
    callBtn.href = `tel:${config.adminPhone}`;
  }

  const waBtn = document.getElementById('whatsappAdminBtn');
  if (waBtn && config.adminPhone) {
    const cleanPhone = config.adminPhone.replace(/^0/, '20'); // تحويل لكود مصر الدولي
    waBtn.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent('السلام عليكم، استفسار بخصوص استمارة مدرسة جمال عبد الناصر الثانوية')}`;
  }
}

// تعبئة رقم قومي تجريبي
function fillDemoId(id) {
  const input = document.getElementById('inputNationalId');
  if (input) {
    input.value = id;
    showLoginAlert('', false);
  }
}

// عرض رسائل التنبيه والخطأ في شاشة الدخول
function showLoginAlert(message, isError = true, extraHtml = '') {
  const alertBox = document.getElementById('loginAlert');
  if (!alertBox) return;

  if (!message && !extraHtml) {
    alertBox.style.display = 'none';
    alertBox.innerHTML = '';
    return;
  }

  alertBox.className = `alert ${isError ? 'alert-danger' : 'alert-warning'}`;
  alertBox.innerHTML = `
    <i class="fa-solid ${isError ? 'fa-circle-xmark' : 'fa-triangle-exclamation'} alert-icon"></i>
    <div style="width: 100%;">
      <div>${message}</div>
      ${extraHtml}
    </div>
  `;
  alertBox.style.display = 'flex';
}

// معالجة التحقق من الرقم القومي عند الدخول
function handleStudentLogin() {
  const input = document.getElementById('inputNationalId');
  const nationalId = input ? input.value.trim() : '';

  showLoginAlert('');

  if (!nationalId) {
    showLoginAlert('يرجى إدخال الرقم القومي المكون من 14 رقماً.');
    return;
  }

  if (!/^\d{14}$/.test(nationalId)) {
    showLoginAlert('الرقم القومي يجب أن يتكون من 14 رقماً صحيحاً فقط (باللغة الإنجليزية).');
    return;
  }

  const student = StorageManager.getStudentByNationalId(nationalId);
  const config = StorageManager.getConfig();

  // الحالة 1: الرقم القومي غير مسجل
  if (!student) {
    showLoginAlert(
      `<strong>الرقم القومي غير مسجل!</strong><br>` +
      `عذراً، هذا الرقم القومي غير مدرج بقاعدة بيانات المدرسة لطلاب الصف الثالث الثانوي. يرجى التواصل مع مسؤول الكنترول (${config.adminName || ''} - هاتف: ${config.adminPhone || ''}) لإدراج رقمك القومي.`
    );
    return;
  }

  currentStudent = student;

  // الحالة 2: الطالب مسجل ومستوفي مسبقاً، وحسابه مقفل
  if (student.isLocked && student.status === 'submitted') {
    const extraHtml = `
      <div style="margin-top: 0.65rem; padding-top: 0.65rem; border-top: 1px dashed rgba(0,0,0,0.15);">
        <div><strong>اسم الطالب:</strong> ${student.name} | <strong>كود الطالب:</strong> ${student.studentCode}</div>
        <div><strong>تاريخ التسجيل:</strong> ${student.submittedAt || 'مسجل مسبقاً'}</div>
        <div style="margin-top: 0.65rem; display: flex; gap: 0.4rem; flex-wrap: wrap;">
          <button type="button" class="btn btn-sm btn-primary" onclick="showReceipt(currentStudent)">
            <i class="fa-solid fa-receipt"></i> عرض وطباعة إيصال التسجيل
          </button>
          <a href="tel:${config.adminPhone || ''}" class="btn btn-sm btn-outline" style="border-color: #d97706; color: #92400e;">
            <i class="fa-solid fa-phone"></i> تواصل مع المسؤول لفتح التعديل
          </a>
        </div>
      </div>
    `;

    showLoginAlert(
      '<strong>تم تسجيل وتأكيد استمارتك مسبقاً بنجاح!</strong><br>' +
      'وفقاً لتعليمات إدارة المدرسة، لا يمكن إعادة تعديل البيانات إلا بعد الحصول على إذن رسمي من مسؤول الكنترول لفتح الحساب.',
      false,
      extraHtml
    );
    return;
  }

  // الحالة 3: الطالب مؤهل للتسجيل
  openStudentForm(student);
}

// فتح نموذج استيفاء البيانات للطالب
function openStudentForm(student) {
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('receiptSection').style.display = 'none';
  document.getElementById('formSection').style.display = 'block';

  document.getElementById('displayStudentName').textContent = student.name;
  document.getElementById('displayStudentCode').textContent = student.studentCode || 'غير محدد';
  document.getElementById('displayNationalId').textContent = student.nationalId;

  if (student.studySystem === 'خدمات') {
    document.getElementById('systemServices').checked = true;
  } else {
    document.getElementById('systemRegular').checked = true;
  }

  if (student.branch) {
    const branchRadio = document.querySelector(`input[name="branch"][value="${student.branch}"]`);
    if (branchRadio) branchRadio.checked = true;
  }

  if (student.phone1) document.getElementById('fieldPhone1').value = student.phone1;
  if (student.phone2) document.getElementById('fieldPhone2').value = student.phone2;
  if (student.fatherJob) document.getElementById('fieldFatherJob').value = student.fatherJob;
  if (student.address) document.getElementById('fieldAddress').value = student.address;

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// حفظ بيانات الطالب وقفل الحساب
function handleSaveStudentData() {
  if (!currentStudent) return;

  const grade = "الصف الثالث الثانوي";
  const studySystem = document.querySelector('input[name="studySystem"]:checked')?.value || 'منتظم';
  const branch = document.querySelector('input[name="branch"]:checked')?.value || 'علمي علوم';

  const phone1 = document.getElementById('fieldPhone1').value.trim();
  const phone2 = document.getElementById('fieldPhone2').value.trim();
  const fatherJob = document.getElementById('fieldFatherJob').value.trim();
  const address = document.getElementById('fieldAddress').value.trim();
  const confirmed = document.getElementById('confirmCheckbox').checked;

  if (!confirmed) {
    alert('يرجى تأكيد الإقرار بصحة البيانات قبل الحفظ.');
    return;
  }

  if (!/^\d{11}$/.test(phone1)) {
    alert('يرجى إدخال رقم هاتف أساسي صحيح مكون من 11 رقماً.');
    return;
  }
  if (!/^\d{11}$/.test(phone2)) {
    alert('يرجى إدخال رقم هاتف بديل صحيح مكون من 11 رقماً.');
    return;
  }

  const updatedData = {
    grade,
    studySystem,
    branch,
    phone1,
    phone2,
    fatherJob,
    address
  };

  const result = StorageManager.submitStudentData(currentStudent.nationalId, updatedData);

  if (result.success) {
    currentStudent = result.student;
    showReceipt(currentStudent);
  } else {
    alert(result.message || 'حدث خطأ أثناء حفظ البيانات، يرجى المحاولة مرة أخرى.');
  }
}

// إظهار إيصال التسجيل الناجح
function showReceipt(student) {
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('formSection').style.display = 'none';
  document.getElementById('receiptSection').style.display = 'block';

  const config = StorageManager.getConfig();

  document.getElementById('receiptStudentName').textContent = student.name || '---';
  document.getElementById('receiptStudentCode').textContent = student.studentCode || '---';
  document.getElementById('receiptNationalId').textContent = student.nationalId || '---';
  document.getElementById('receiptStudySystem').textContent = student.studySystem || '---';
  document.getElementById('receiptBranch').textContent = student.branch || '---';
  document.getElementById('receiptPhone1').textContent = student.phone1 || '---';
  document.getElementById('receiptPhone2').textContent = student.phone2 || '---';
  document.getElementById('receiptFatherJob').textContent = student.fatherJob || '---';
  document.getElementById('receiptAddress').textContent = student.address || '---';
  document.getElementById('receiptDate').textContent = student.submittedAt || new Date().toLocaleString('ar-EG');
  document.getElementById('receiptAcademicYear').textContent = config.academicYear || '2024 / 2025';
  document.getElementById('receiptAdminName').textContent = config.adminName || '';
  document.getElementById('receiptAdminPhone').textContent = config.adminPhone || '';

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// إعادة ضبط البوابة
function resetStudentPortal() {
  currentStudent = null;
  const input = document.getElementById('inputNationalId');
  if (input) input.value = '';
  showLoginAlert('');

  document.getElementById('formSection').style.display = 'none';
  document.getElementById('receiptSection').style.display = 'none';
  document.getElementById('loginSection').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
