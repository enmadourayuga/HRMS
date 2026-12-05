import React, { useState, useMemo } from 'react';
import { API } from '../api';
import { validateTextRange } from '../utils/validation';

export default function DepartmentsPage({
  isHR,
  departments = [],
  employees = [],
  onRefresh,
  addToast
}) {
  const [searchQuery, setSearchQuery] = useState('');

  // Department modal state (create / edit)
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [deptError, setDeptError] = useState('');
  const [deptSaving, setDeptSaving] = useState(false);

  // Inline Add Job Title state per department
  const [addingJobDeptId, setAddingJobDeptId] = useState(null);
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobHasManager, setNewJobHasManager] = useState(false);
  const [jobSaving, setJobSaving] = useState(false);

  // Inline Edit Job Title state
  const [editingJobId, setEditingJobId] = useState(null);
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editJobHasManager, setEditJobHasManager] = useState(false);

  const employeeCountsByDept = useMemo(() => {
    const counts = {};
    for (const emp of employees) {
      const key = (emp.department || '').trim().toLowerCase();
      if (key) counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [employees]);

  const filteredDepartments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(d => {
      const matchDept =
        d.name.toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q);
      const matchJob = (d.job_titles || []).some(j =>
        j.title.toLowerCase().includes(q)
      );
      return matchDept || matchJob;
    });
  }, [departments, searchQuery]);

  const openCreateDeptModal = () => {
    setEditingDept(null);
    setDeptForm({ name: '', description: '' });
    setDeptError('');
    setDeptModalOpen(true);
  };

  const openEditDeptModal = (dept) => {
    setEditingDept(dept);
    setDeptForm({ name: dept.name || '', description: dept.description || '' });
    setDeptError('');
    setDeptModalOpen(true);
  };

  const handleSaveDepartment = async (e) => {
    e.preventDefault();
    setDeptError('');
    const nameErr = validateTextRange(deptForm.name, 'Department name', 2, 100);
    if (nameErr) {
      setDeptError(nameErr);
      return;
    }
    if ((deptForm.description || '').trim().length > 1000) {
      setDeptError('Description cannot exceed 1000 characters.');
      return;
    }

    try {
      setDeptSaving(true);
      const payload = {
        name: deptForm.name.trim(),
        description: (deptForm.description || '').trim()
      };
      if (editingDept) {
        await API.updateDepartment(editingDept.id, payload);
        addToast?.(`Department "${payload.name}" updated!`, 'success');
      } else {
        await API.createDepartment(payload);
        addToast?.(`Department "${payload.name}" created!`, 'success');
      }
      setDeptModalOpen(false);
      onRefresh?.();
    } catch (err) {
      setDeptError(err.message || 'Failed to save department.');
    } finally {
      setDeptSaving(false);
    }
  };

  const handleDeleteDepartment = async (dept) => {
    const count = employeeCountsByDept[dept.name.toLowerCase()] || 0;
    const msg = count > 0
      ? `Delete department "${dept.name}"? ${count} employee(s) currently reference this department.`
      : `Are you sure you want to delete the "${dept.name}" department?`;
    if (!window.confirm(msg)) return;

    try {
      await API.deleteDepartment(dept.id);
      addToast?.(`Department "${dept.name}" deleted.`, 'success');
      onRefresh?.();
    } catch (err) {
      addToast?.(err.message || 'Failed to delete department.', 'error');
    }
  };

  const handleAddJobTitle = async (e, deptId) => {
    e.preventDefault();
    const err = validateTextRange(newJobTitle, 'Job title', 2, 100);
    if (err) {
      addToast?.(err, 'error');
      return;
    }
    try {
      setJobSaving(true);
      await API.createJobTitle({
        department: deptId,
        title: newJobTitle.trim(),
        has_reporting_manager: newJobHasManager
      });
      addToast?.(`Job title "${newJobTitle.trim()}" added!`, 'success');
      setAddingJobDeptId(null);
      setNewJobTitle('');
      setNewJobHasManager(false);
      onRefresh?.();
    } catch (errRes) {
      addToast?.(errRes.message || 'Failed to add job title.', 'error');
    } finally {
      setJobSaving(false);
    }
  };

  const startEditJobTitle = (jt) => {
    setEditingJobId(jt.id);
    setEditJobTitle(jt.title);
    setEditJobHasManager(Boolean(jt.has_reporting_manager));
  };

  const handleSaveJobTitle = async (jt) => {
    const err = validateTextRange(editJobTitle, 'Job title', 2, 100);
    if (err) {
      addToast?.(err, 'error');
      return;
    }
    try {
      setJobSaving(true);
      await API.updateJobTitle(jt.id, {
        title: editJobTitle.trim(),
        has_reporting_manager: editJobHasManager
      });
      addToast?.(`Job title "${editJobTitle.trim()}" updated!`, 'success');
      setEditingJobId(null);
      onRefresh?.();
    } catch (errRes) {
      addToast?.(errRes.message || 'Failed to update job title.', 'error');
    } finally {
      setJobSaving(false);
    }
  };

  const handleToggleReportingManager = async (jt) => {
    try {
      await API.updateJobTitle(jt.id, {
        has_reporting_manager: !jt.has_reporting_manager
      });
      addToast?.(
        `"${jt.title}" ${!jt.has_reporting_manager ? 'now requires' : 'no longer requires'} a reporting manager.`,
        'success'
      );
      onRefresh?.();
    } catch (err) {
      addToast?.(err.message || 'Failed to update job title setting.', 'error');
    }
  };

  const handleDeleteJobTitle = async (jt) => {
    if (!window.confirm(`Delete job title "${jt.title}"?`)) return;
    try {
      await API.deleteJobTitle(jt.id);
      addToast?.(`Job title "${jt.title}" removed.`, 'success');
      onRefresh?.();
    } catch (err) {
      addToast?.(err.message || 'Failed to delete job title.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Departments & Designations</h2>
          <p className="text-xs text-slate-500">
            Organize departments, descriptions, job titles, and reporting manager requirements
          </p>
        </div>
        {isHR && (
          <button
            onClick={openCreateDeptModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 self-start sm:self-auto"
          >
            <i className="fa-solid fa-plus"></i> New Department
          </button>
        )}
      </div>

      {/* Search bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search departments or job titles..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <span className="text-xs text-slate-400 font-medium hidden sm:inline">
          {filteredDepartments.length} department{filteredDepartments.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Empty state */}
      {filteredDepartments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 text-lg">
            <i className="fa-solid fa-sitemap"></i>
          </div>
          <h3 className="font-bold text-slate-900 text-sm mb-1">No departments found</h3>
          <p className="text-xs text-slate-500 mb-4">
            {searchQuery
              ? 'Try adjusting your search query.'
              : isHR
                ? 'Create your first department to organize job titles and employees.'
                : 'No departments have been configured yet.'}
          </p>
          {isHR && !searchQuery && (
            <button
              onClick={openCreateDeptModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-sm"
            >
              <i className="fa-solid fa-plus mr-1.5"></i> Create Department
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredDepartments.map(dept => {
            const empCount = employeeCountsByDept[dept.name.toLowerCase()] || 0;
            const jobTitles = dept.job_titles || [];
            const isAddingJob = addingJobDeptId === dept.id;

            return (
              <div
                key={dept.id}
                className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <i className="fa-solid fa-building"></i>
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-base leading-tight">{dept.name}</h3>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {empCount} employee{empCount === 1 ? '' : 's'} • {jobTitles.length} job title{jobTitles.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    {isHR && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditDeptModal(dept)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Edit department"
                        >
                          <i className="fa-solid fa-pen-to-square text-xs"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDepartment(dept)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete department"
                        >
                          <i className="fa-solid fa-trash-can text-xs"></i>
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {dept.description ? dept.description : <span className="italic text-slate-400">No description provided.</span>}
                  </p>

                  {/* Job Titles List */}
                  <div className="pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Job Titles / Designations
                      </span>
                      {isHR && !isAddingJob && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingJobDeptId(dept.id);
                            setNewJobTitle('');
                            setNewJobHasManager(false);
                          }}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 flex items-center gap-1"
                        >
                          <i className="fa-solid fa-plus text-[10px]"></i> Add Job Title
                        </button>
                      )}
                    </div>

                    {jobTitles.length === 0 && !isAddingJob ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        No job titles added under this department yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {jobTitles.map(jt => (
                          <div
                            key={jt.id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-wrap items-center justify-between gap-2"
                          >
                            {editingJobId === jt.id ? (
                              <div className="w-full space-y-2">
                                <input
                                  type="text"
                                  value={editJobTitle}
                                  onChange={e => setEditJobTitle(e.target.value)}
                                  placeholder="Job title"
                                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-700 font-medium cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={editJobHasManager}
                                      onChange={e => setEditJobHasManager(e.target.checked)}
                                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    Has Reporting Manager
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingJobId(null)}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={jobSaving}
                                      onClick={() => handleSaveJobTitle(jt)}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-semibold text-slate-800 truncate">{jt.title}</span>
                                  {jt.has_reporting_manager ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                                      <i className="fa-solid fa-user-tie text-[9px]"></i> Reporting Manager
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-200/70 text-slate-500">
                                      No Manager
                                    </span>
                                  )}
                                </div>

                                {isHR && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleReportingManager(jt)}
                                      title={jt.has_reporting_manager ? 'Disable reporting manager requirement' : 'Require reporting manager'}
                                      className="px-2 py-1 rounded-lg text-[10px] font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors"
                                    >
                                      {jt.has_reporting_manager ? 'Unset Mgr' : 'Set Mgr'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startEditJobTitle(jt)}
                                      title="Edit job title"
                                      className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                    >
                                      <i className="fa-solid fa-pen text-[10px]"></i>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteJobTitle(jt)}
                                      title="Delete job title"
                                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                    >
                                      <i className="fa-solid fa-trash-can text-[10px]"></i>
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Add Job Title Form */}
                    {isHR && isAddingJob && (
                      <form
                        onSubmit={(e) => handleAddJobTitle(e, dept.id)}
                        className="mt-2.5 p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2.5"
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={newJobTitle}
                          onChange={e => setNewJobTitle(e.target.value)}
                          placeholder="e.g. Senior Software Engineer"
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newJobHasManager}
                              onChange={e => setNewJobHasManager(e.target.checked)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            Has Reporting Manager
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAddingJobDeptId(null)}
                              className="px-3 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={jobSaving}
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
                            >
                              {jobSaving ? 'Adding...' : 'Add'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Department Modal */}
      {deptModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl modal-enter">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm font-bold">
                  <i className="fa-solid fa-sitemap"></i>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingDept ? 'Edit Department' : 'Create Department'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingDept ? 'Update department name or description' : 'Add a new department to the organization'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDeptModalOpen(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {deptError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation shrink-0"></i>
                <span>{deptError}</span>
              </div>
            )}

            <form onSubmit={handleSaveDepartment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={deptForm.name}
                  onChange={e => {
                    setDeptError('');
                    setDeptForm({ ...deptForm, name: e.target.value });
                  }}
                  placeholder="e.g. Engineering"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description <span className="text-slate-400 font-normal text-[10px]">(Optional)</span>
                </label>
                <textarea
                  rows="3"
                  maxLength={1000}
                  value={deptForm.description}
                  onChange={e => {
                    setDeptError('');
                    setDeptForm({ ...deptForm, description: e.target.value });
                  }}
                  placeholder="Describe the department's responsibilities and scope..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeptModalOpen(false)}
                  disabled={deptSaving}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deptSaving}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-md flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {deptSaving && <i className="fa-solid fa-spinner fa-spin"></i>}
                  {editingDept ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
