import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest, getDefaultApiUrl } from './src/services/api';
import { Button as FormButton, ChoiceRow as FormChoiceRow, Field as FormField } from './src/components/FormFields';
import StudentRecordsPanel from './src/components/StudentRecordsPanel';
import ClassPicker from './src/components/ClassPicker';
import TermPicker from './src/components/TermPicker';
import AdminManagementScreen from './src/components/AdminManagementScreen';

const LEVELS = ['Nursery', 'Primary', 'Secondary'];
const GENDERS = ['Female', 'Male'];
const RELATIONSHIPS = ['Mother', 'Father', 'Guardian', 'Sponsor', 'Other'];
const STATUS_FILTERS = ['All', 'Active', 'Transferred', 'Graduated', 'Withdrawn'];
const PAGE_SIZE = 25;

export default function App() {
  const [apiUrl, setApiUrl] = useState(getDefaultApiUrl);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState('login');
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ total: 0, limit: PAGE_SIZE, offset: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editingStudent, setEditingStudent] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    date_of_birth: '',
    gender: 'Female',
    school_level: 'Primary',
    class_id: '',
    status: 'Active',
    nationality: '',
    religion: '',
    home_address: '',
    admission_date: '',
    term_id: '',
    guardian_name: '',
    guardian_relationship: 'Mother',
    guardian_phone: '',
  });
  const [transfer, setTransfer] = useState({ transfer_date: '', destination_school: '', reason: '' });

  const canManageStudents = ['Administrator', 'Head Teacher', 'Records Officer'].includes(user?.role);

  const loadStudents = useCallback(async (query = '', status = '', offset = 0, append = false) => {
    const params = [];
    if (query.trim()) params.push(`search=${encodeURIComponent(query.trim())}`);
    if (status) params.push(`status=${encodeURIComponent(status)}`);
    params.push(`limit=${PAGE_SIZE}`, `offset=${offset}`);
    const result = await apiRequest(apiUrl, `/students?${params.join('&')}`, { token });
    setStudents(current => append ? [...current, ...result.data] : result.data);
    setPagination(result.pagination || { total: result.data.length, limit: PAGE_SIZE, offset });
  }, [apiUrl, token]);

  const loadAppData = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const [studentResult, classResult, termResult] = await Promise.all([
        apiRequest(apiUrl, '/students', { token }),
        apiRequest(apiUrl, '/classes', { token }),
        apiRequest(apiUrl, '/terms', { token }),
      ]);
      setStudents(studentResult.data);
      setPagination(studentResult.pagination || { total: studentResult.data.length, limit: PAGE_SIZE, offset: 0 });
      setClasses(classResult.data);
      setTerms(termResult.data);
      setScreen('home');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    if (token) loadAppData();
  }, [token, loadAppData]);

  async function signIn() {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(apiUrl, '/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
      });
      setUser(result.data.user);
      setToken(result.data.token);
      setPassword('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    setToken('');
    setUser(null);
    setStudents([]);
    setSelectedStudent(null);
    setEditingStudent(false);
    setEditForm(null);
    setSearch('');
    setAppliedSearch('');
    setStatusFilter('');
    setPagination({ total: 0, limit: PAGE_SIZE, offset: 0 });
    setError('');
    setScreen('login');
  }

  async function showStudent(student) {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(apiUrl, `/students/${student.student_id}`, { token });
      setSelectedStudent(result.data);
      setScreen('detail');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function beginStudentEdit() {
    if (!selectedStudent) return;
    setEditForm({
      first_name: selectedStudent.first_name || '',
      last_name: selectedStudent.last_name || '',
      date_of_birth: String(selectedStudent.date_of_birth || '').slice(0, 10),
      gender: selectedStudent.gender || 'Female',
      school_level: selectedStudent.school_level || 'Primary',
      nationality: selectedStudent.nationality || '',
      religion: selectedStudent.religion || '',
      home_address: selectedStudent.home_address || '',
      admission_date: String(selectedStudent.admission_date || '').slice(0, 10),
    });
    setEditingStudent(true);
    setError('');
  }

  async function saveStudentEdit() {
    const requiredFields = [
      ['first_name', 'First name'],
      ['last_name', 'Last name'],
      ['date_of_birth', 'Date of birth'],
      ['admission_date', 'Admission date'],
    ];
    const missing = requiredFields.find(([key]) => !editForm?.[key]?.trim());
    if (missing) {
      setError(`${missing[1]} is required.`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(apiUrl, `/students/${selectedStudent.student_id}`, {
        method: 'PATCH',
        token,
        body: {
          first_name: editForm.first_name.trim(),
          last_name: editForm.last_name.trim(),
          date_of_birth: editForm.date_of_birth.trim(),
          gender: editForm.gender,
          ...(!selectedStudent.class_id ? { school_level: editForm.school_level } : {}),
          nationality: editForm.nationality.trim() || null,
          religion: editForm.religion.trim() || null,
          home_address: editForm.home_address.trim() || null,
          admission_date: editForm.admission_date.trim(),
        },
      });
      setSelectedStudent(result.data);
      setEditingStudent(false);
      setEditForm(null);
      await loadStudents(appliedSearch, statusFilter);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadMoreStudents() {
    if (loadingMore || students.length >= pagination.total) return;
    setLoadingMore(true);
    setError('');
    try {
      await loadStudents(appliedSearch, statusFilter, students.length, true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function refreshStudentList(query = search, status = statusFilter) {
    setBusy(true);
    setError('');
    try {
      await loadStudents(query, status);
      setAppliedSearch(query.trim());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function createStudent() {
    const requiredFields = [
      ['first_name', 'First name'],
      ['last_name', 'Last name'],
      ['date_of_birth', 'Date of birth'],
      ['admission_date', 'Admission date'],
      ['guardian_name', 'Guardian name'],
      ['guardian_phone', 'Guardian phone'],
    ];
    const missing = requiredFields.find(([key]) => !form[key].trim());
    if (missing) {
      setError(`${missing[1]} is required.`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const created = await apiRequest(apiUrl, '/students', {
        method: 'POST',
        token,
        body: {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          date_of_birth: form.date_of_birth.trim(),
          gender: form.gender,
          school_level: form.school_level,
          class_id: form.class_id ? Number(form.class_id) : null,
          nationality: form.nationality.trim() || null,
          religion: form.religion.trim() || null,
          home_address: form.home_address.trim() || null,
          status: 'Active',
          admission_date: form.admission_date.trim(),
          term_id: form.term_id ? Number(form.term_id) : null,
          guardians: [{
            full_name: form.guardian_name.trim(),
            relationship: form.guardian_relationship,
            phone: form.guardian_phone.trim(),
            is_primary_contact: true,
          }],
        },
      });
      Alert.alert('Student registered', `Generated admission number: ${created.data.admission_no}`);
      await loadStudents(appliedSearch, statusFilter);
      setScreen('home');
      setForm(current => ({
        ...current,
        first_name: '',
        last_name: '',
        date_of_birth: '',
        class_id: '',
        nationality: '',
        religion: '',
        home_address: '',
        admission_date: '',
        term_id: '',
        guardian_name: '',
        guardian_phone: '',
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitTransfer() {
    if (!transfer.transfer_date.trim()) {
      setError('Transfer date is required (YYYY-MM-DD).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiRequest(apiUrl, `/students/${selectedStudent.student_id}/transfer`, {
        method: 'POST',
        token,
        body: transfer,
      });
      setTransfer({ transfer_date: '', destination_school: '', reason: '' });
      await loadStudents(appliedSearch, statusFilter);
      const result = await apiRequest(apiUrl, `/students/${selectedStudent.student_id}`, { token });
      setSelectedStudent(result.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveStudent() {
    Alert.alert('Archive student?', 'This marks the student as Withdrawn. The record is retained.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError('');
          try {
            await apiRequest(apiUrl, `/students/${selectedStudent.student_id}`, { method: 'DELETE', token });
            await loadStudents(appliedSearch, statusFilter);
            setScreen('home');
          } catch (requestError) {
            setError(requestError.message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  function updateForm(key, value) {
    setForm(current => ({ ...current, [key]: value }));
  }

  function pageTitle() {
    if (screen === 'login') return 'SIMS';
    if (screen === 'new') return 'Register student';
    if (screen === 'detail') return 'Student record';
    if (screen === 'admin') return 'Staff & accounts';
    return 'Students';
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          {screen !== 'login' && (
            <TouchableOpacity onPress={() => { setError(''); setScreen(screen === 'detail' ? 'home' : 'home'); }}>
              <Text style={styles.backText}>‹  Back</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.title}>{pageTitle()}</Text>
          {user && <Text style={styles.userText}>{user.full_name || user.username}</Text>}
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        {busy && <ActivityIndicator color="#176b5b" style={styles.spinner} />}

        {screen === 'login' && (
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.heading}>Sign in to your school</Text>
            <Text style={styles.help}>
              On a phone, this uses your computer's Expo network address when available. Keep both devices on the same Wi-Fi, or enter your computer's Wi-Fi IP address.
            </Text>
            <Field styles={styles} label="API address" value={apiUrl} onChangeText={setApiUrl} placeholder="http://192.168.1.10/SIMS/SIMS/api" autoCapitalize="none" autoCorrect={false} />
            <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
            <Button title="Sign in" onPress={signIn} disabled={busy || !username.trim() || !password} />
            <Text style={styles.help}>API check: open {apiUrl.replace(/\/+$/, '')}/health in your computer's browser.</Text>
          </ScrollView>
        )}

        {screen === 'home' && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.actionRow}>
              {canManageStudents && <TouchableOpacity style={styles.primaryButton} onPress={() => { setError(''); setScreen('new'); }}>
                <Text style={styles.primaryButtonText}>+ Register student</Text>
              </TouchableOpacity>}
              <TouchableOpacity style={styles.secondaryButton} onPress={signOut}>
                <Text style={styles.secondaryButtonText}>Sign out</Text>
              </TouchableOpacity>
            </View>
            {user?.role === 'Administrator' && (
              <TouchableOpacity style={styles.secondaryButton} onPress={() => { setError(''); setScreen('admin'); }}>
                <Text style={styles.secondaryButtonText}>Manage staff & accounts</Text>
              </TouchableOpacity>
            )}
            <Text style={styles.summary}>{pagination.total} student{pagination.total === 1 ? '' : 's'}{statusFilter ? ` · ${statusFilter}` : ' in total'}</Text>
            <Field label="Search students" value={search} onChangeText={setSearch} placeholder="Name or admission number" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {STATUS_FILTERS.map(filter => {
                const value = filter === 'All' ? '' : filter;
                const selected = statusFilter === value;
                return (
                  <TouchableOpacity
                    key={filter}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.filterChip, selected && styles.filterChipSelected]}
                    onPress={() => { setStatusFilter(value); refreshStudentList(search, value); }}
                  >
                    <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>{filter}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => refreshStudentList()} disabled={busy}>
              <Text style={styles.secondaryButtonText}>Search / refresh</Text>
            </TouchableOpacity>
            {students.length === 0 ? (
              <Text style={styles.help}>No students found. Register one, or check that your database has student records.</Text>
            ) : students.map(student => (
              <TouchableOpacity key={student.student_id} style={styles.studentCard} onPress={() => showStudent(student)}>
                <View style={styles.cardTop}>
                  <Text style={styles.studentName}>{student.first_name} {student.last_name}</Text>
                  <Text style={[styles.status, student.status !== 'Active' && styles.statusMuted]}>{student.status}</Text>
                </View>
                <Text style={styles.cardInfo}>{student.admission_no} · {student.class_name || 'No class assigned'}</Text>
              </TouchableOpacity>
            ))}
            {students.length < pagination.total && (
              <TouchableOpacity style={styles.secondaryButton} onPress={loadMoreStudents} disabled={loadingMore}>
                <Text style={styles.secondaryButtonText}>{loadingMore ? 'Loading…' : `Load more (${pagination.total - students.length} remaining)`}</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        {screen === 'admin' && user?.role === 'Administrator' && (
          <AdminManagementScreen apiUrl={apiUrl} token={token} />
        )}

        {screen === 'new' && (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.help}>Enter dates as YYYY-MM-DD. Choose a class and term if available.</Text>
            <Text style={styles.help}>The admission number will be generated automatically when you save the student.</Text>
            <Field label="First name" value={form.first_name} onChangeText={v => updateForm('first_name', v)} />
            <Field label="Last name" value={form.last_name} onChangeText={v => updateForm('last_name', v)} />
            <Field label="Date of birth (YYYY-MM-DD)" value={form.date_of_birth} onChangeText={v => updateForm('date_of_birth', v)} placeholder="2018-04-12" />
            <Field label="Nationality (optional)" value={form.nationality} onChangeText={v => updateForm('nationality', v)} />
            <Field label="Religion (optional)" value={form.religion} onChangeText={v => updateForm('religion', v)} />
            <Field label="Home address (optional)" value={form.home_address} onChangeText={v => updateForm('home_address', v)} />
            <ChoiceRow label="Gender" choices={GENDERS} value={form.gender} onChange={v => updateForm('gender', v)} />
            <ClassPicker
              classes={classes}
              label="Class (optional)"
              value={form.class_id}
              optional
              onChange={(value, selectedClass) => setForm(current => ({
                ...current,
                class_id: value,
                ...(selectedClass ? { school_level: selectedClass.school_level } : {}),
              }))}
            />
            <Field label="Admission date (YYYY-MM-DD)" value={form.admission_date} onChangeText={v => updateForm('admission_date', v)} placeholder="2026-01-12" />
            <TermPicker terms={terms} label="Academic term" value={form.term_id} optional onChange={value => updateForm('term_id', value)} />
            <Text style={styles.sectionTitle}>Primary guardian</Text>
            <Field label="Guardian full name" value={form.guardian_name} onChangeText={v => updateForm('guardian_name', v)} />
            <ChoiceRow label="Relationship" choices={RELATIONSHIPS} value={form.guardian_relationship} onChange={v => updateForm('guardian_relationship', v)} />
            <Field label="Guardian phone" value={form.guardian_phone} onChangeText={v => updateForm('guardian_phone', v)} keyboardType="phone-pad" />
            <Button title="Save student" onPress={createStudent} disabled={busy} />
          </ScrollView>
        )}

        {screen === 'detail' && selectedStudent && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.detailTop}>
              <View style={styles.detailIdentity}>
                <Text style={styles.heading}>{editingStudent ? 'Edit student' : `${selectedStudent.first_name} ${selectedStudent.last_name}`}</Text>
                {!editingStudent && <Text style={styles.cardInfo}>Admission no. {selectedStudent.admission_no}</Text>}
              </View>
              {canManageStudents && !editingStudent && (
                <TouchableOpacity style={styles.editButton} onPress={beginStudentEdit} accessibilityRole="button">
                  <Text style={styles.editButtonText}>Edit</Text>
                </TouchableOpacity>
              )}
            </View>

            {editingStudent && editForm ? (
              <>
                <Text style={styles.help}>Update the student’s profile. Dates must use YYYY-MM-DD.</Text>
                <Field label="First name" value={editForm.first_name} onChangeText={v => setEditForm(current => ({ ...current, first_name: v }))} />
                <Field label="Last name" value={editForm.last_name} onChangeText={v => setEditForm(current => ({ ...current, last_name: v }))} />
                <Field label="Date of birth (YYYY-MM-DD)" value={editForm.date_of_birth} onChangeText={v => setEditForm(current => ({ ...current, date_of_birth: v }))} placeholder="2018-04-12" />
                <Field label="Nationality (optional)" value={editForm.nationality} onChangeText={v => setEditForm(current => ({ ...current, nationality: v }))} />
                <Field label="Religion (optional)" value={editForm.religion} onChangeText={v => setEditForm(current => ({ ...current, religion: v }))} />
                <Field label="Home address (optional)" value={editForm.home_address} onChangeText={v => setEditForm(current => ({ ...current, home_address: v }))} />
                <ChoiceRow label="Gender" choices={GENDERS} value={editForm.gender} onChange={v => setEditForm(current => ({ ...current, gender: v }))} />
                {selectedStudent.class_id
                  ? <Text style={styles.help}>Use Enrolment history below to change this student’s level or class so the school history is preserved.</Text>
                  : <ChoiceRow label="School level" choices={LEVELS} value={editForm.school_level} onChange={v => setEditForm(current => ({ ...current, school_level: v }))} />}
                <Field label="Admission date (YYYY-MM-DD)" value={editForm.admission_date} onChangeText={v => setEditForm(current => ({ ...current, admission_date: v }))} placeholder="2026-01-12" />
                <View style={styles.actionRow}>
                  <View style={styles.actionCell}><Button title="Save changes" onPress={saveStudentEdit} disabled={busy} /></View>
                  <View style={styles.actionCell}>
                    <TouchableOpacity style={styles.secondaryButton} onPress={() => { setEditingStudent(false); setEditForm(null); setError(''); }}>
                      <Text style={styles.secondaryButtonText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.detailCard}>
                  <Text style={styles.detailLine}>Status: <Text style={styles.detailValue}>{selectedStudent.status}</Text></Text>
                  <Text style={styles.detailLine}>Level: <Text style={styles.detailValue}>{selectedStudent.school_level}</Text> · Gender: <Text style={styles.detailValue}>{selectedStudent.gender}</Text></Text>
                  <Text style={styles.detailLine}>Class: <Text style={styles.detailValue}>{selectedStudent.class_name || 'Not assigned'}{selectedStudent.stream ? ` ${selectedStudent.stream}` : ''}</Text></Text>
                  <Text style={styles.detailLine}>Date of birth: <Text style={styles.detailValue}>{selectedStudent.date_of_birth}</Text></Text>
                  {!!selectedStudent.nationality && <Text style={styles.detailLine}>Nationality: <Text style={styles.detailValue}>{selectedStudent.nationality}</Text></Text>}
                  {!!selectedStudent.religion && <Text style={styles.detailLine}>Religion: <Text style={styles.detailValue}>{selectedStudent.religion}</Text></Text>}
                  {!!selectedStudent.home_address && <Text style={styles.detailLine}>Home address: <Text style={styles.detailValue}>{selectedStudent.home_address}</Text></Text>}
                  <Text style={[styles.detailLine, styles.lastDetailLine]}>Admission date: <Text style={styles.detailValue}>{selectedStudent.admission_date}</Text></Text>
                </View>
                {(selectedStudent.transfers || []).length > 0 && (
                  <>
                    <Text style={styles.sectionTitle}>Transfers</Text>
                    {selectedStudent.transfers.map(item => <Text key={item.transfer_id} style={styles.detailLine}>{item.transfer_date} · {item.destination_school || 'Destination not specified'}</Text>)}
                  </>
                )}
                {selectedStudent.status === 'Active' && canManageStudents && (
                  <>
                    <Text style={styles.sectionTitle}>Record transfer</Text>
                    <Field label="Transfer date (YYYY-MM-DD)" value={transfer.transfer_date} onChangeText={v => setTransfer(current => ({ ...current, transfer_date: v }))} placeholder="2026-10-26" />
                    <Field label="Destination school (optional)" value={transfer.destination_school} onChangeText={v => setTransfer(current => ({ ...current, destination_school: v }))} />
                    <Field label="Reason (optional)" value={transfer.reason} onChangeText={v => setTransfer(current => ({ ...current, reason: v }))} />
                    <Button title="Record transfer" onPress={submitTransfer} disabled={busy} />
                  </>
                )}
                {(user?.role === 'Administrator' || user?.role === 'Head Teacher') && selectedStudent.status !== 'Withdrawn' && (
                  <View style={styles.archiveButton}>
                    <Button title="Archive as Withdrawn" color="#a33232" onPress={archiveStudent} disabled={busy} />
                  </View>
                )}
                <StudentRecordsPanel
                  apiUrl={apiUrl}
                  token={token}
                  student={selectedStudent}
                  classes={classes}
                  terms={terms}
                  canManage={canManageStudents}
                  canManageActivities={canManageStudents || user?.role === 'Class Teacher'}
                  onStudentUpdated={setSelectedStudent}
                />
              </>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Button({ title, onPress, disabled, color }) {
  return <FormButton title={title} onPress={onPress} disabled={disabled} color={color} styles={styles} />;
}

function Field(props) {
  return <FormField {...props} styles={styles} />;
}

function ChoiceRow(props) {
  return <FormChoiceRow {...props} styles={styles} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f3f6f8' },
  container: { flex: 1 },
  header: { minHeight: 64, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e3e8ed' },
  title: { color: '#163b37', fontSize: 23, fontWeight: '700' },
  backText: { color: '#176b5b', fontWeight: '600', marginBottom: 4 },
  userText: { position: 'absolute', right: 20, bottom: 15, color: '#687386', fontSize: 12 },
  content: { padding: 20, paddingBottom: 42 },
  heading: { color: '#163b37', fontSize: 21, fontWeight: '700', marginBottom: 8 },
  help: { color: '#667386', lineHeight: 20, marginBottom: 16 },
  field: { marginBottom: 14 },
  label: { color: '#354253', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#cbd4dc', borderRadius: 8, backgroundColor: '#fff', color: '#1e2935', paddingHorizontal: 12, fontSize: 16 },
  primaryButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b5b', borderRadius: 8, paddingHorizontal: 16, marginBottom: 12 },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#176b5b', borderRadius: 8, paddingHorizontal: 14, marginBottom: 12 },
  secondaryButtonText: { color: '#176b5b', fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
  actionRow: { flexDirection: 'row', gap: 10 },
  summary: { color: '#667386', marginBottom: 12, marginTop: 2 },
  studentCard: { backgroundColor: '#fff', borderRadius: 9, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e3e8ed' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  studentName: { color: '#1f2b37', fontSize: 16, fontWeight: '700' },
  status: { color: '#176b5b', fontSize: 12, fontWeight: '700' },
  statusMuted: { color: '#718096' },
  cardInfo: { color: '#667386', marginTop: 6 },
  filterRow: { gap: 8, paddingVertical: 2, paddingBottom: 12 },
  filterChip: { borderWidth: 1, borderColor: '#cbd4dc', backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 13, borderRadius: 18 },
  filterChipSelected: { borderColor: '#176b5b', backgroundColor: '#e6f3ef' },
  filterChipText: { color: '#506071', fontSize: 13, fontWeight: '600' },
  filterChipTextSelected: { color: '#176b5b', fontWeight: '700' },
  choices: { gap: 8, paddingVertical: 2 },
  choice: { borderWidth: 1, borderColor: '#cbd4dc', backgroundColor: '#fff', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 18 },
  choiceSelected: { borderColor: '#176b5b', backgroundColor: '#e6f3ef' },
  choiceText: { color: '#354253' },
  choiceTextSelected: { color: '#176b5b', fontWeight: '700' },
  sectionTitle: { color: '#163b37', fontSize: 17, fontWeight: '700', marginTop: 12, marginBottom: 10 },
  detailLine: { color: '#354253', fontSize: 15, marginBottom: 9 },
  detailTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  detailIdentity: { flex: 1 },
  editButton: { minWidth: 68, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#176b5b', borderRadius: 9, paddingHorizontal: 14 },
  editButtonText: { color: '#176b5b', fontWeight: '700' },
  detailCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3e8ed', borderRadius: 12, padding: 16, marginBottom: 8 },
  detailValue: { color: '#1f2b37', fontWeight: '600' },
  lastDetailLine: { marginBottom: 0 },
  actionCell: { flex: 1 },
  errorBox: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 8, backgroundColor: '#fdeaea' },
  errorText: { color: '#9b2424', lineHeight: 20 },
  spinner: { marginTop: 10 },
  archiveButton: { marginTop: 18 },
});
