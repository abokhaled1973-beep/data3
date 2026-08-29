import sqlite3
import os
from datetime import datetime
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from werkzeug.security import generate_password_hash, check_password_hash

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'school_database.db')

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # Create students table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            national_id TEXT UNIQUE NOT NULL,
            student_name TEXT NOT NULL,
            student_code TEXT NOT NULL,
            grade TEXT DEFAULT 'الصف الثالث الثانوي',
            track TEXT,              -- الشعبة: علمي علوم / علمي رياضة / أدبي
            phone1 TEXT,             -- رقم الهاتف الأول
            phone2 TEXT,             -- رقم الهاتف الثاني (ولي الأمر)
            father_job TEXT,         -- مهنة الوالد
            address TEXT,            -- العنوان بالتفصيل
            photo TEXT,              -- مسار الصورة الشخصية مقاس 4*6
            enrollment_type TEXT DEFAULT 'منتظم', -- نوع القيد: منتظم / خدمات
            is_submitted INTEGER DEFAULT 0,  -- هل قام بملء وحفظ البيانات
            is_locked INTEGER DEFAULT 0,     -- هل حسابه مقفل يمنع الدخول
            submitted_at TEXT,
            updated_at TEXT
        )
    ''')

    # Migration for photo column if table already exists
    try:
        cursor.execute("ALTER TABLE students ADD COLUMN photo TEXT")
    except sqlite3.OperationalError:
        pass # Already exists

    # Migration for enrollment_type column if table already exists
    try:
        cursor.execute("ALTER TABLE students ADD COLUMN enrollment_type TEXT DEFAULT 'منتظم'")
    except sqlite3.OperationalError:
        pass # Already exists

    # Create admins table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            name TEXT NOT NULL,
            created_at TEXT
        )
    ''')

    # Create school settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    ''')

    # Insert default admin if none exists
    cursor.execute("SELECT * FROM admins WHERE username = 'admin'")
    if not cursor.fetchone():
        default_pwd = generate_password_hash("admin123")
        cursor.execute(
            "INSERT INTO admins (username, password_hash, name, created_at) VALUES (?, ?, ?, ?)",
            ('admin', default_pwd, 'إدارة مدرسة جمال عبد الناصر', datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
        )

    # Insert default school settings
    cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('school_name', 'مدرسة جمال عبد الناصر الثانوية')")
    cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('academic_year', '2025 / 2026')")
    cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('portal_announcement', 'أهلاً بكم في بوابة تسجيل بيانات طلاب مدرسة جمال عبد الناصر. يرجى إدخال الرقم القومي والتأكد من دقة البيانات قبل الحفظ.')")

    # Add sample demo students if database is empty
    cursor.execute("SELECT COUNT(*) as count FROM students")
    count = cursor.fetchone()['count']
    if count == 0:
        sample_students = [
            ('30501010101234', 'أحمد محمد علي حسن', '1001', 'الصف الثالث الثانوي'),
            ('30502020202345', 'محمود إبراهيم خليل السيد', '1002', 'الصف الثالث الثانوي'),
            ('30503030303456', 'سارة خالد عبد الرحمن محمد', '1003', 'الصف الثالث الثانوي'),
            ('30504040404567', 'عمر ياسر توفيق مصطفى', '1004', 'الصف الثالث الثانوي'),
            ('30505050505678', 'فاطمة حسن محمود يوسف', '1005', 'الصف الثالث الثانوي')
        ]
        for nid, name, code, grade in sample_students:
            cursor.execute(
                "INSERT INTO students (national_id, student_name, student_code, grade, is_submitted, is_locked) VALUES (?, ?, ?, ?, 0, 0)",
                (nid, name, code, grade)
            )

    # Ensure all existing students are Grade 3
    cursor.execute("UPDATE students SET grade = 'الصف الثالث الثانوي' WHERE grade != 'الصف الثالث الثانوي' OR grade IS NULL")

    conn.commit()
    conn.close()

# --- Student Methods ---

def get_student_by_national_id(national_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM students WHERE national_id = ?", (national_id.strip(),))
    student = cursor.fetchone()
    conn.close()
    return dict(student) if student else None

def get_student_by_id(student_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
    student = cursor.fetchone()
    conn.close()
    return dict(student) if student else None

def update_student_data(national_id, grade, track, phone1, phone2, father_job, address, photo=None, enrollment_type='منتظم'):
    conn = get_db_connection()
    cursor = conn.cursor()
    now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    
    if photo:
        cursor.execute('''
            UPDATE students
            SET grade = ?, track = ?, phone1 = ?, phone2 = ?, father_job = ?, address = ?, photo = ?, enrollment_type = ?,
                is_submitted = 1, is_locked = 1, submitted_at = COALESCE(submitted_at, ?), updated_at = ?
            WHERE national_id = ?
        ''', (grade, track, phone1, phone2, father_job, address, photo, enrollment_type, now_str, now_str, national_id.strip()))
    else:
        cursor.execute('''
            UPDATE students
            SET grade = ?, track = ?, phone1 = ?, phone2 = ?, father_job = ?, address = ?, enrollment_type = ?,
                is_submitted = 1, is_locked = 1, submitted_at = COALESCE(submitted_at, ?), updated_at = ?
            WHERE national_id = ?
        ''', (grade, track, phone1, phone2, father_job, address, enrollment_type, now_str, now_str, national_id.strip()))
    conn.commit()
    conn.close()

# --- Admin Student Management Methods ---

def get_all_students(search=None, status_filter=None, track_filter=None, grade_filter=None, enrollment_filter=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = "SELECT * FROM students WHERE 1=1"
    params = []

    if search:
        s = f"%{search.strip()}%"
        query += " AND (student_name LIKE ? OR national_id LIKE ? OR student_code LIKE ? OR phone1 LIKE ? OR phone2 LIKE ?)"
        params.extend([s, s, s, s, s])

    if status_filter:
        if status_filter == 'submitted':
            query += " AND is_submitted = 1"
        elif status_filter == 'pending':
            query += " AND is_submitted = 0"
        elif status_filter == 'locked':
            query += " AND is_locked = 1"
        elif status_filter == 'unlocked':
            query += " AND is_locked = 0"

    if track_filter:
        query += " AND track = ?"
        params.append(track_filter)

    if grade_filter:
        query += " AND grade = ?"
        params.append(grade_filter)

    if enrollment_filter:
        query += " AND enrollment_type = ?"
        params.append(enrollment_filter)

    query += " ORDER BY id DESC"
    cursor.execute(query, params)
    students = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return students

def add_single_student(national_id, student_name, student_code, grade='الصف الثالث الثانوي', enrollment_type='منتظم'):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO students (national_id, student_name, student_code, grade, enrollment_type, is_submitted, is_locked) VALUES (?, ?, ?, ?, ?, 0, 0)",
            (national_id.strip(), student_name.strip(), student_code.strip(), grade.strip(), enrollment_type.strip())
        )
        conn.commit()
        conn.close()
        return True, "تمت إضافة الطالب بنجاح"
    except sqlite3.IntegrityError:
        conn.close()
        return False, "الرقم القومي مسجل بالفعل لطالب آخر"
    except Exception as e:
        conn.close()
        return False, f"حدث خطأ أثناء الإضافة: {str(e)}"

def update_student_admin(student_id, national_id, student_name, student_code, grade, track, phone1, phone2, father_job, address, is_locked, photo=None, enrollment_type='منتظم'):
    conn = get_db_connection()
    cursor = conn.cursor()
    now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    try:
        if photo:
            cursor.execute('''
                UPDATE students
                SET national_id = ?, student_name = ?, student_code = ?, grade = ?, track = ?,
                    phone1 = ?, phone2 = ?, father_job = ?, address = ?, photo = ?, enrollment_type = ?, is_locked = ?, updated_at = ?
                WHERE id = ?
            ''', (national_id.strip(), student_name.strip(), student_code.strip(), grade, track,
                  phone1, phone2, father_job, address, photo, enrollment_type, int(is_locked), now_str, student_id))
        else:
            cursor.execute('''
                UPDATE students
                SET national_id = ?, student_name = ?, student_code = ?, grade = ?, track = ?,
                    phone1 = ?, phone2 = ?, father_job = ?, address = ?, enrollment_type = ?, is_locked = ?, updated_at = ?
                WHERE id = ?
            ''', (national_id.strip(), student_name.strip(), student_code.strip(), grade, track,
                  phone1, phone2, father_job, address, enrollment_type, int(is_locked), now_str, student_id))
        conn.commit()
        conn.close()
        return True, "تم تحديث بيانات الطالب بنجاح"
    except sqlite3.IntegrityError:
        conn.close()
        return False, "الرقم القومي مسجل بالفعل لطالب آخر"
    except Exception as e:
        conn.close()
        return False, f"حدث خطأ: {str(e)}"

def delete_student(student_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM students WHERE id = ?", (student_id,))
    conn.commit()
    conn.close()

def unlock_student(student_id):
    """منح إذن للطالب لإعادة الدخول وتعديل البيانات"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE students SET is_locked = 0 WHERE id = ?", (student_id,))
    conn.commit()
    conn.close()

def lock_student(student_id):
    """إعادة قفل حساب الطالب"""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE students SET is_locked = 1 WHERE id = ?", (student_id,))
    conn.commit()
    conn.close()

def get_dashboard_stats():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) as total FROM students")
    total = cursor.fetchone()['total']

    cursor.execute("SELECT COUNT(*) as submitted FROM students WHERE is_submitted = 1")
    submitted = cursor.fetchone()['submitted']

    pending = total - submitted

    # Track stats
    cursor.execute("SELECT track, COUNT(*) as count FROM students WHERE is_submitted = 1 AND track IS NOT NULL AND track != '' GROUP BY track")
    tracks = {row['track']: row['count'] for row in cursor.fetchall()}

    # Enrollment type stats (منتظم / خدمات)
    cursor.execute("SELECT COUNT(*) as count FROM students WHERE enrollment_type = 'منتظم' AND is_submitted = 1")
    regular_count = cursor.fetchone()['count']

    cursor.execute("SELECT COUNT(*) as count FROM students WHERE enrollment_type = 'خدمات' AND is_submitted = 1")
    services_count = cursor.fetchone()['count']

    # Locked stats
    cursor.execute("SELECT COUNT(*) as locked FROM students WHERE is_locked = 1")
    locked = cursor.fetchone()['locked']

    conn.close()
    return {
        'total': total,
        'submitted': submitted,
        'pending': pending,
        'locked': locked,
        'unlocked': total - locked,
        'tracks': tracks,
        'regular': regular_count,
        'services': services_count
    }

# --- Excel Import & Export ---

def import_students_from_excel(file_path):
    wb = openpyxl.load_workbook(file_path)
    sheet = wb.active
    
    added_count = 0
    skipped_count = 0
    errors = []

    conn = get_db_connection()
    cursor = conn.cursor()

    # Assumes headers are in row 1: [الرقم القومي, اسم الطالب, كود الطالب, الصف (اختياري)]
    for row_idx, row in enumerate(sheet.iter_rows(min_row=2, values_only=True), start=2):
        if not row or not any(row):
            continue
        
        nid = str(row[0]).strip() if row[0] is not None else ""
        name = str(row[1]).strip() if len(row) > 1 and row[1] is not None else ""
        code = str(row[2]).strip() if len(row) > 2 and row[2] is not None else ""
        grade = str(row[3]).strip() if len(row) > 3 and row[3] is not None else "الصف الثالث الثانوي"

        # If clean float from excel (e.g. 3050... .0)
        if nid.endswith('.0'):
            nid = nid[:-2]
        if code.endswith('.0'):
            code = code[:-2]

        if not nid or not name:
            skipped_count += 1
            errors.append(f"السطر {row_idx}: بيانات ناقصة (الاسم أو الرقم القومي غير موجود)")
            continue

        try:
            cursor.execute(
                "INSERT INTO students (national_id, student_name, student_code, grade, enrollment_type, is_submitted, is_locked) VALUES (?, ?, ?, ?, 'منتظم', 0, 0)",
                (nid, name, code, grade)
            )
            added_count += 1
        except sqlite3.IntegrityError:
            skipped_count += 1
            errors.append(f"السطر {row_idx}: الرقم القومي ({nid}) مسجل مسبقاً")

    conn.commit()
    conn.close()
    return added_count, skipped_count, errors

def generate_students_excel(students):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "بيانات الطلاب"
    ws.views.sheetView[0].rightToLeft = True

    # Styling
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    header_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Arial", size=14, bold=True, color="1E3A8A")
    data_font = Font(name="Arial", size=10)
    border = Border(
        left=Side(style='thin', color='D1D5DB'),
        right=Side(style='thin', color='D1D5DB'),
        top=Side(style='thin', color='D1D5DB'),
        bottom=Side(style='thin', color='D1D5DB')
    )
    align_center = Alignment(horizontal='center', vertical='center', wrap_text=True)
    align_right = Alignment(horizontal='right', vertical='center')

    # Title row
    ws.merge_cells("A1:L1")
    ws["A1"] = "كشف وتجميع بيانات طلاب - مدرسة جمال عبد الناصر الثانوية"
    ws["A1"].font = title_font
    ws["A1"].alignment = align_center
    ws.row_dimensions[1].height = 30

    headers = [
        "م", "الرقم القومي", "اسم الطالب", "كود الطالب", "الصف", "نوع القيد",
        "الشعبة", "رقم الهاتف 1", "رقم الهاتف 2 (ولي الأمر)", "مهنة الوالد",
        "العنوان بالتفصيل", "حالة التسجيل"
    ]

    ws.append([]) # Row 2 empty
    ws.append(headers) # Row 3 headers
    ws.row_dimensions[3].height = 25

    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=3, column=col_num)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = align_center
        cell.border = border

    # Fill data
    for idx, st in enumerate(students, start=1):
        status_text = "تم الحفظ" if st.get('is_submitted') else "لم يسجل بعد"
        row_data = [
            idx,
            st.get('national_id', ''),
            st.get('student_name', ''),
            st.get('student_code', ''),
            st.get('grade', ''),
            st.get('enrollment_type', 'منتظم') or 'منتظم',
            st.get('track', '') or '-',
            st.get('phone1', '') or '-',
            st.get('phone2', '') or '-',
            st.get('father_job', '') or '-',
            st.get('address', '') or '-',
            status_text
        ]
        ws.append(row_data)
        current_row = ws.max_row
        ws.row_dimensions[current_row].height = 22
        
        for col_num in range(1, len(headers) + 1):
            c = ws.cell(row=current_row, column=col_num)
            c.font = data_font
            c.border = border
            if col_num in [1, 2, 4, 5, 6, 7, 8, 9, 12]:
                c.alignment = align_center
            else:
                c.alignment = align_right

    # Column widths
    col_widths = [6, 20, 28, 14, 18, 14, 15, 16, 18, 18, 32, 14]
    for col_idx, width in enumerate(col_widths, start=1):
        col_letter = openpyxl.utils.get_column_letter(col_idx)
        ws.column_dimensions[col_letter].width = width

    return wb

def create_sample_import_template():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "نموذج استيراد الطلاب"
    ws.views.sheetView[0].rightToLeft = True

    header_fill = PatternFill(start_color="1E40AF", end_color="1E40AF", fill_type="solid")
    header_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
    align_center = Alignment(horizontal='center', vertical='center')

    headers = ["الرقم القومي (14 رقم)", "اسم الطالب رباعي", "كود الطالب", "الصف الدراسي"]
    ws.append(headers)
    ws.row_dimensions[1].height = 25

    for col in range(1, 5):
        c = ws.cell(row=1, column=col)
        c.fill = header_fill
        c.font = header_font
        c.alignment = align_center

    # Sample rows
    sample_rows = [
        ("30501010101234", "محمد أحمد محمود حسن", "1001", "الصف الثالث الثانوي"),
        ("30502020202345", "محمود إبراهيم خليل السيد", "1002", "الصف الثالث الثانوي"),
        ("30503030303456", "سارة خالد عبد الرحمن محمد", "1003", "الصف الثالث الثانوي")
    ]
    for r in sample_rows:
        ws.append(r)

    ws.column_dimensions['A'].width = 24
    ws.column_dimensions['B'].width = 30
    ws.column_dimensions['C'].width = 16
    ws.column_dimensions['D'].width = 22

    return wb

# --- Admin Authentication & Settings ---

def authenticate_admin(username, password):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM admins WHERE username = ?", (username.strip(),))
    admin = cursor.fetchone()
    conn.close()
    if admin and check_password_hash(admin['password_hash'], password):
        return dict(admin)
    return None

def change_admin_password(admin_id, old_password, new_password):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM admins WHERE id = ?", (admin_id,))
    admin = cursor.fetchone()
    if not admin:
        conn.close()
        return False, "المسؤول غير موجود"
    if not check_password_hash(admin['password_hash'], old_password):
        conn.close()
        return False, "كلمة المرور الحالية غير صحيحة"
    
    new_hash = generate_password_hash(new_password)
    cursor.execute("UPDATE admins SET password_hash = ? WHERE id = ?", (new_hash, admin_id))
    conn.commit()
    conn.close()
    return True, "تم تغيير كلمة المرور بنجاح"

def get_settings():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT key, value FROM settings")
    settings = {row['key']: row['value'] for row in cursor.fetchall()}
    conn.close()
    return settings

def update_settings(school_name, academic_year, portal_announcement):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE settings SET value = ? WHERE key = 'school_name'", (school_name,))
    cursor.execute("UPDATE settings SET value = ? WHERE key = 'academic_year'", (academic_year,))
    cursor.execute("UPDATE settings SET value = ? WHERE key = 'portal_announcement'", (portal_announcement,))
    conn.commit()
    conn.close()
