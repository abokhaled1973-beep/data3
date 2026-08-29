import unittest
import io
import os
from app import app
from database import get_db_connection, init_db, get_student_by_national_id, unlock_student, lock_student, generate_students_excel, import_students_from_excel

class GamalAbdelNasserSchoolTests(unittest.TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        app.config['WTF_CSRF_ENABLED'] = False
        self.client = app.test_client()
        init_db()

    def test_student_login_invalid_national_id(self):
        """Test rejection of non-existent National ID"""
        response = self.client.post('/student/check', data={'national_id': '99999999999999'}, follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertIn('غير مدرج بقاعدة بيانات المدرسة'.encode('utf-8'), response.data)

    def test_student_login_valid_flow_and_lock(self):
        """Test full student flow: enter ID -> fill form -> submit -> verify locked -> try re-login"""
        test_nid = '30501010101234'
        
        # 1. Unlock student first to ensure clean state
        conn = get_db_connection()
        conn.execute("UPDATE students SET is_submitted = 0, is_locked = 0 WHERE national_id = ?", (test_nid,))
        conn.commit()
        conn.close()

        # 2. Check National ID
        response = self.client.post('/student/check', data={'national_id': test_nid}, follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertIn('أحمد محمد علي حسن'.encode('utf-8'), response.data)
        self.assertIn('1001'.encode('utf-8'), response.data)

        # 3. Submit data with photo & enrollment_type
        submit_data = {
            'grade': 'الصف الثالث الثانوي',
            'track': 'علمي علوم',
            'enrollment_type': 'خدمات',
            'phone1': '01012345678',
            'phone2': '01198765432',
            'father_job': 'معلم لغة عربية',
            'address': 'محافظة الجيزة - شارع الهرم',
            'photo': (io.BytesIO(b"fake-image-bytes"), 'student_photo.jpg')
        }
        submit_response = self.client.post('/student/submit', data=submit_data, content_type='multipart/form-data', follow_redirects=True)
        self.assertEqual(submit_response.status_code, 200)
        self.assertIn('تم حفظ وتأكيد بياناتك بنجاح'.encode('utf-8'), submit_response.data)

        # 4. Verify student is now locked in DB
        student = get_student_by_national_id(test_nid)
        self.assertEqual(student['is_submitted'], 1)
        self.assertEqual(student['is_locked'], 1)
        self.assertEqual(student['track'], 'علمي علوم')
        self.assertEqual(student['enrollment_type'], 'خدمات')

        # 5. Try logging in again - should be blocked
        recheck = self.client.post('/student/check', data={'national_id': test_nid}, follow_redirects=True)
        self.assertEqual(recheck.status_code, 200)
        self.assertIn('تم تسجيل وتأكيد بياناتك مسبقاً'.encode('utf-8'), recheck.data)

    def test_admin_unlock_student_permission(self):
        """Test that Admin unlocking a student allows them to enter again"""
        test_nid = '30502020202345'
        student = get_student_by_national_id(test_nid)
        lock_student(student['id'])

        # Try logging in while locked
        res1 = self.client.post('/student/check', data={'national_id': test_nid}, follow_redirects=True)
        self.assertIn('تم تسجيل وتأكيد بياناتك مسبقاً'.encode('utf-8'), res1.data)

        # Admin unlocks student
        unlock_student(student['id'])

        # Try logging in after unlock
        res2 = self.client.post('/student/check', data={'national_id': test_nid}, follow_redirects=True)
        self.assertIn('استمارة تسجيل بيانات الطالب'.encode('utf-8'), res2.data)

    def test_admin_login_and_export(self):
        """Test admin authentication and Excel export"""
        # Login
        login_res = self.client.post('/admin/login', data={'username': 'admin', 'password': 'admin123'}, follow_redirects=True)
        self.assertEqual(login_res.status_code, 200)
        self.assertIn('لوحة التحكم والإحصائيات'.encode('utf-8'), login_res.data)

        # Export Excel
        export_res = self.client.get('/admin/export/excel')
        self.assertEqual(export_res.status_code, 200)
        self.assertEqual(export_res.mimetype, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        self.assertGreater(len(export_res.data), 1000)

if __name__ == '__main__':
    unittest.main()
