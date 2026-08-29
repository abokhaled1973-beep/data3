// Convert Arabic/Eastern numbers to English digits
function convertArabicNumbers(str) {
  if (!str) return '';
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return str.replace(/[٠-٩]/g, function (d) {
    return arabicNumerals.indexOf(d);
  });
}

document.addEventListener('DOMContentLoaded', function () {
  // 1. National ID Input validation & conversion
  const nidInputs = document.querySelectorAll('.national-id-input');
  nidInputs.forEach(input => {
    input.addEventListener('input', function (e) {
      let val = convertArabicNumbers(this.value);
      // Remove any non-digits
      val = val.replace(/\D/g, '');
      if (val.length > 14) {
        val = val.slice(0, 14);
      }
      this.value = val;

      const counter = document.getElementById('nidCounter');
      if (counter) {
        counter.textContent = `${val.length} / 14 رقم`;
        if (val.length === 14) {
          counter.classList.remove('text-muted', 'text-danger');
          counter.classList.add('text-success', 'fw-bold');
        } else {
          counter.classList.remove('text-success');
          counter.classList.add('text-muted');
        }
      }
    });
  });

  // 2. Phone numbers input sanitization
  const phoneInputs = document.querySelectorAll('.phone-input');
  phoneInputs.forEach(input => {
    input.addEventListener('input', function (e) {
      let val = convertArabicNumbers(this.value);
      val = val.replace(/\D/g, '');
      if (val.length > 11) {
        val = val.slice(0, 11);
      }
      this.value = val;
    });
  });

  // 3. Selection cards styling (Track & Enrollment Type)
  const allCardRadios = document.querySelectorAll('.track-selection-card input[type="radio"]');
  allCardRadios.forEach(radio => {
    radio.addEventListener('change', function () {
      const groupName = this.getAttribute('name');
      document.querySelectorAll(`input[name="${groupName}"]`).forEach(r => {
        const parent = r.closest('.track-selection-card');
        if (parent) parent.classList.remove('selected');
      });
      if (this.checked) {
        const parentCard = this.closest('.track-selection-card');
        if (parentCard) parentCard.classList.add('selected');
      }
    });
  });

  // 4. Student Form Submission Confirmation
  const studentForm = document.getElementById('studentDataForm');
  if (studentForm) {
    studentForm.addEventListener('submit', function (e) {
      const p1 = document.getElementById('phone1')?.value.trim();
      const p2 = document.getElementById('phone2')?.value.trim();
      const track = document.querySelector('input[name="track"]:checked');
      const address = document.getElementById('address')?.value.trim();
      const fatherJob = document.getElementById('father_job')?.value.trim();

      if (!track) {
        e.preventDefault();
        alert('يرجى تحديد الشعبة (علمي علوم / علمي رياضة / أدبي).');
        return;
      }

      if (!p1 || p1.length < 10) {
        e.preventDefault();
        alert('يرجى إدخال رقم هاتف صحيح للطالب (11 رقم).');
        return;
      }

      if (!p2 || p2.length < 10) {
        e.preventDefault();
        alert('يرجى إدخال رقم هاتف صحيح لولي الأمر (11 رقم).');
        return;
      }

      if (!fatherJob) {
        e.preventDefault();
        alert('يرجى كتابة مهنة الوالد.');
        return;
      }

      if (!address || address.length < 5) {
        e.preventDefault();
        alert('يرجى كتابة العنوان بالتفصيل (المحافظة - المركز / القرية - الشارع).');
        return;
      }

      const confirmed = confirm('تنبيه هام:\nهل أنت متأكد من صحة جميع البيانات المدخلة؟\nبمجرد الضغط على تأكيد، سيتم حفظ البيانات وإغلاق الاستمارة ولن يمكنك التعديل مرة أخرى إلا بإذن من إدارة المدرسة.');
      if (!confirmed) {
        e.preventDefault();
      }
    });
  }

  // 5. Photo Live Preview (4x6)
  const photoInput = document.getElementById('photoInput');
  const photoPreviewImg = document.getElementById('photoPreviewImg');
  const photoPlaceholder = document.getElementById('photoPlaceholder');

  if (photoInput && photoPreviewImg) {
    photoInput.addEventListener('change', function () {
      const file = this.files[0];
      if (file) {
        if (!file.type.startsWith('image/')) {
          alert('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP).');
          this.value = '';
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          alert('حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 10 ميجابايت.');
          this.value = '';
          return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
          photoPreviewImg.src = e.target.result;
          photoPreviewImg.style.display = 'block';
          if (photoPlaceholder) photoPlaceholder.style.display = 'none';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // 6. Auto dismiss bootstrap alerts after 6 seconds
  setTimeout(function () {
    const alerts = document.querySelectorAll('.alert:not(.alert-permanent)');
    alerts.forEach(function (alert) {
      try {
        const bsAlert = new bootstrap.Alert(alert);
        bsAlert.close();
      } catch (e) {}
    });
  }, 6000);
});
