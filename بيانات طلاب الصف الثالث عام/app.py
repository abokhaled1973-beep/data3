import os
import io
import time
from werkzeug.utils import secure_filename
from flask import Flask, render_template, request, redirect, url_for, flash, session, send_file, jsonify
from database import (
    init_db, get_student_by_national_id, get_student_by_id, update_student_data,
    get_all_students, add_single_student, update_student_admin, delete_student,
    unlock_student, lock_student, get_dashboard_stats, import_students_from_excel,
    generate_students_excel, create_sample_import_template, authenticate_admin,
    change_admin_password, get_settings, update_settings
)

app = Flask(__name__)
app.secret_key = 'gamal_abdel_nasser_school_secret_key_2026'

# Configure upload directory for student photos
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'uploads', 'photos')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Ensure database is initialized
init_db()

# Global context processor to provide school settings to all templates
@app.context_processor
def inject_school_settings():
    settings = get_settings()
    return dict(school_settings=settings)

# ==========================================
# 1. STUDENT PORTAL ROUTES (بوابة الطلاب)
# ==========================================

@app.route('/')
@app.route('/student')
@app.route('/student/login')
def student_login():
    return render_template('student_login.html')

@app.route('/student/check', methods=['POST'])
def student_check():
    national_id = request.form.get('national_id', '').strip()

    if not national_id:
        flash('يرجى إدخال الرقم القومي المكون من 14 رقم.', 'danger')
        return redirect(url_for('student_login'))

    # Clean non-digits
    national_id = ''.join([c for c in national_id if c.isdigit()])

    if len(national_id) != 14:
        flash('الرقم القومي غير صحيح. يجب أن يتكون من 14 رقماً بالتمام.', 'danger')
        return redirect(url_for('student_login'))

    student = get_student_by_national_id(national_id)

    if not student:
        flash('عذراً، هذا الرقم القومي غير مدرج بقاعدة بيانات المدرسة. يرجى مراجعة إدارة المدرسة لإدراج بياناتك.', 'danger')
        return redirect(url_for('student_login'))

    # Check if student is locked (already submitted and no admin unlock permission)
    if student['is_locked'] == 1:
        session['locked_student'] = {
            'name': student['student_name'],
            'national_id': student['national_id'],
            'code': student['student_code'],
            'photo': student.get('photo'),
            'submitted_at': student['submitted_at']
        }
        return redirect(url_for('student_locked'))

    # If valid and unlocked, set session and redirect to form
    session['student_national_id'] = student['national_id']
    return redirect(url_for('student_form'))

@app.route('/student/form')
def student_form():
    nid = session.get('student_national_id')
    if not nid:
        flash('يرجى إدخال الرقم القومي أولاً للدخول.', 'warning')
        return redirect(url_for('student_login'))

    student = get_student_by_national_id(nid)
    if not student:
        session.pop('student_national_id', None)
        flash('الطالب غير موجود.', 'danger')
        return redirect(url_for('student_login'))

    if student['is_locked'] == 1:
        return redirect(url_for('student_locked'))

    return render_template('student_form.html', student=student)

@app.route('/student/submit', methods=['POST'])
def student_submit():
    nid = session.get('student_national_id')
    if not nid:
        flash('انتهت الجلسة. يرجى إعادة إدخال الرقم القومي.', 'danger')
        return redirect(url_for('student_login'))

    student = get_student_by_national_id(nid)
    if not student:
        flash('الطالب غير مسجل.', 'danger')
        return redirect(url_for('student_login'))

    grade = request.form.get('grade', 'الصف الثالث الثانوي').strip()
    track = request.form.get('track', '').strip()
    enrollment_type = request.form.get('enrollment_type', 'منتظم').strip()
    phone1 = request.form.get('phone1', '').strip()
    phone2 = request.form.get('phone2', '').strip()
    father_job = request.form.get('father_job', '').strip()
    address = request.form.get('address', '').strip()

    # Validate required text fields
    if not all([grade, track, enrollment_type, phone1, phone2, father_job, address]):
        flash('يرجى ملء جميع الحقول المطلوبة والتأكد من صحتها.', 'danger')
        return redirect(url_for('student_form'))

    # Photo upload handling
    photo_rel_path = student.get('photo')
    photo_file = request.files.get('photo')

    if photo_file and photo_file.filename != '':
        if not allowed_file(photo_file.filename):
            flash('نوع ملف الصورة غير مدعوم. يرجى رفع صورة بصيغة (JPG, PNG, WEBP).', 'danger')
            return redirect(url_for('student_form'))

        ext = photo_file.filename.rsplit('.', 1)[1].lower()
        filename = f"{nid}_{int(time.time())}.{ext}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        photo_file.save(filepath)
        photo_rel_path = f"uploads/photos/{filename}"
    elif not photo_rel_path:
        # Photo is mandatory
        flash('يجب رفع الصورة الشخصية للطالب (مقاس 4*6) لإتمام التسجيل.', 'danger')
        return redirect(url_for('student_form'))

    # Save data & lock student account
    update_student_data(nid, grade, track, phone1, phone2, father_job, address, photo=photo_rel_path, enrollment_type=enrollment_type)

    # Fetch updated info for success page
    updated_student = get_student_by_national_id(nid)
    session.pop('student_national_id', None)
    session['registered_student'] = updated_student

    return redirect(url_for('student_success'))

@app.route('/student/success')
def student_success():
    student = session.get('registered_student')
    if not student:
        return redirect(url_for('student_login'))
    return render_template('student_success.html', student=student)

@app.route('/student/locked')
def student_locked():
    student = session.get('locked_student')
    return render_template('student_locked.html', student=student)

# ==========================================
# 2. ADMIN PORTAL ROUTES (بوابة المسؤول)
# ==========================================

def is_admin_logged_in():
    return session.get('admin_id') is not None

@app.route('/admin')
def admin_root():
    if is_admin_logged_in():
        return redirect(url_for('admin_dashboard'))
    return redirect(url_for('admin_login'))

@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login():
    if is_admin_logged_in():
        return redirect(url_for('admin_dashboard'))

    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()

        admin = authenticate_admin(username, password)
        if admin:
            session['admin_id'] = admin['id']
            session['admin_name'] = admin['name']
            session['admin_username'] = admin['username']
            flash(f'مرحباً بك، {admin["name"]}', 'success')
            return redirect(url_for('admin_dashboard'))
        else:
            flash('اسم المستخدم أو كلمة المرور غير صحيحة.', 'danger')

    return render_template('admin_login.html')

@app.route('/admin/logout')
def admin_logout():
    session.pop('admin_id', None)
    session.pop('admin_name', None)
    session.pop('admin_username', None)
    flash('تم تسجيل الخروج بنجاح.', 'info')
    return redirect(url_for('admin_login'))

@app.route('/admin/dashboard')
def admin_dashboard():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    stats = get_dashboard_stats()
    recent_students = get_all_students()[:8] # Get 8 most recent
    return render_template('admin_dashboard.html', stats=stats, recent_students=recent_students)

@app.route('/admin/students')
def admin_students():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    search = request.args.get('search', '')
    status_filter = request.args.get('status', '')
    track_filter = request.args.get('track', '')
    grade_filter = request.args.get('grade', '')
    enrollment_filter = request.args.get('enrollment', '')

    students = get_all_students(
        search=search,
        status_filter=status_filter,
        track_filter=track_filter,
        grade_filter=grade_filter,
        enrollment_filter=enrollment_filter
    )
    return render_template('admin_students.html',
                           students=students,
                           search=search,
                           status_filter=status_filter,
                           track_filter=track_filter,
                           grade_filter=grade_filter,
                           enrollment_filter=enrollment_filter)

@app.route('/admin/students/add', methods=['POST'])
def admin_add_student():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    nid = request.form.get('national_id', '').strip()
    name = request.form.get('student_name', '').strip()
    code = request.form.get('student_code', '').strip()
    grade = request.form.get('grade', 'الصف الثالث الثانوي').strip()
    enrollment_type = request.form.get('enrollment_type', 'منتظم').strip()

    if not nid or not name or not code:
        flash('يرجى ملء جميع الحقول المطلوبة (الرقم القومي، الاسم، الكود).', 'danger')
        return redirect(url_for('admin_students'))

    success, msg = add_single_student(nid, name, code, grade, enrollment_type=enrollment_type)
    if success:
        flash(msg, 'success')
    else:
        flash(msg, 'danger')

    return redirect(url_for('admin_students'))

@app.route('/admin/students/edit/<int:student_id>', methods=['GET', 'POST'])
def admin_edit_student(student_id):
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    student = get_student_by_id(student_id)
    if not student:
        flash('الطالب غير موجود.', 'danger')
        return redirect(url_for('admin_students'))

    if request.method == 'POST':
        nid = request.form.get('national_id', '').strip()
        name = request.form.get('student_name', '').strip()
        code = request.form.get('student_code', '').strip()
        grade = request.form.get('grade', '').strip()
        track = request.form.get('track', '').strip()
        enrollment_type = request.form.get('enrollment_type', 'منتظم').strip()
        phone1 = request.form.get('phone1', '').strip()
        phone2 = request.form.get('phone2', '').strip()
        father_job = request.form.get('father_job', '').strip()
        address = request.form.get('address', '').strip()
        is_locked = 1 if request.form.get('is_locked') == '1' else 0

        # Photo update
        photo_rel_path = student.get('photo')
        photo_file = request.files.get('photo')
        if photo_file and photo_file.filename != '':
            if allowed_file(photo_file.filename):
                ext = photo_file.filename.rsplit('.', 1)[1].lower()
                filename = f"{nid}_{int(time.time())}.{ext}"
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                photo_file.save(filepath)
                photo_rel_path = f"uploads/photos/{filename}"

        success, msg = update_student_admin(student_id, nid, name, code, grade, track,
                                            phone1, phone2, father_job, address, is_locked, photo=photo_rel_path, enrollment_type=enrollment_type)
        if success:
            flash(msg, 'success')
            return redirect(url_for('admin_students'))
        else:
            flash(msg, 'danger')

    return render_template('admin_student_edit.html', student=student)

@app.route('/admin/students/delete/<int:student_id>', methods=['POST'])
def admin_delete_student(student_id):
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    delete_student(student_id)
    flash('تم حذف الطالب بنجاح.', 'success')
    return redirect(url_for('admin_students'))

@app.route('/admin/students/unlock/<int:student_id>', methods=['POST'])
def admin_unlock_student(student_id):
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    unlock_student(student_id)
    flash('تم منح الإذن بنجاح! يستطيع الطالب الآن تسجيل الدخول وتعديل بياناته.', 'success')
    return redirect(request.referrer or url_for('admin_students'))

@app.route('/admin/students/lock/<int:student_id>', methods=['POST'])
def admin_lock_student(student_id):
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    lock_student(student_id)
    flash('تم قفل حساب الطالب بنجاح.', 'info')
    return redirect(request.referrer or url_for('admin_students'))

@app.route('/admin/export/excel')
def admin_export_excel():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    search = request.args.get('search', '')
    status_filter = request.args.get('status', '')
    track_filter = request.args.get('track', '')
    grade_filter = request.args.get('grade', '')
    enrollment_filter = request.args.get('enrollment', '')

    students = get_all_students(
        search=search,
        status_filter=status_filter,
        track_filter=track_filter,
        grade_filter=grade_filter,
        enrollment_filter=enrollment_filter
    )
    
    wb = generate_students_excel(students)
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)

    filename = f"بيانات_طلاب_مدرسة_جمال_عبد_الناصر.xlsx"
    return send_file(
        output,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )

@app.route('/admin/import/excel', methods=['POST'])
def admin_import_excel():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    if 'excel_file' not in request.files:
        flash('يرجى اختيار ملف Excel للرفع.', 'danger')
        return redirect(url_for('admin_students'))

    file = request.files['excel_file']
    if file.filename == '':
        flash('لم يتم تحديد أي ملف.', 'danger')
        return redirect(url_for('admin_students'))

    if not (file.filename.endswith('.xlsx') or file.filename.endswith('.xls')):
        flash('نوع الملف غير مدعوم. يرجى رفع ملف بصيغة .xlsx أو .xls', 'danger')
        return redirect(url_for('admin_students'))

    try:
        temp_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'temp_import.xlsx')
        file.save(temp_path)
        added, skipped, errors = import_students_from_excel(temp_path)
        if os.path.exists(temp_path):
            os.remove(temp_path)

        flash(f'تم إدراج {added} طالب بنجاح! (تم تخطي {skipped} طالب مكرر أو به أخطاء).', 'success')
        if errors and len(errors) <= 5:
            for err in errors:
                flash(err, 'warning')
    except Exception as e:
        flash(f'حدث خطأ أثناء قراءة الملف: {str(e)}', 'danger')

    return redirect(url_for('admin_students'))

@app.route('/admin/template/excel')
def admin_download_template():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    wb = create_sample_import_template()
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)

    return send_file(
        output,
        as_attachment=True,
        download_name="نموذج_كشف_طلاب_مدرسة_جمال_عبد_الناصر.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )

@app.route('/admin/settings', methods=['GET', 'POST'])
def admin_settings():
    if not is_admin_logged_in():
        return redirect(url_for('admin_login'))

    if request.method == 'POST':
        action = request.form.get('action')

        if action == 'update_info':
            school_name = request.form.get('school_name', '').strip()
            academic_year = request.form.get('academic_year', '').strip()
            portal_announcement = request.form.get('portal_announcement', '').strip()
            update_settings(school_name, academic_year, portal_announcement)
            flash('تم حفظ إعدادات المدرسة بنجاح.', 'success')

        elif action == 'change_password':
            old_pwd = request.form.get('old_password', '')
            new_pwd = request.form.get('new_password', '')
            confirm_pwd = request.form.get('confirm_password', '')

            if not old_pwd or not new_pwd:
                flash('يرجى ملء جميع حقول كلمة المرور.', 'danger')
            elif new_pwd != confirm_pwd:
                flash('كلمة المرور الجديدة غير متطابقة.', 'danger')
            elif len(new_pwd) < 6:
                flash('كلمة المرور يجب أن لا تقل عن 6 خانات.', 'danger')
            else:
                success, msg = change_admin_password(session['admin_id'], old_pwd, new_pwd)
                if success:
                    flash(msg, 'success')
                else:
                    flash(msg, 'danger')

        return redirect(url_for('admin_settings'))

    settings = get_settings()
    return render_template('admin_settings.html', settings=settings)

if __name__ == '__main__':
    print("Starting Gamal Abdel Nasser School Web System...")
    print("Student Portal: http://localhost:5000/")
    print("Admin Portal:   http://localhost:5000/admin (Default user: admin / admin123)")
    app.run(host='0.0.0.0', port=5000, debug=True)
