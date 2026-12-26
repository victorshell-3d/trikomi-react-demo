import { createState, onMount } from '@trikomi/core/ui';
import { Link, navigate } from '../router';
import DashboardLayout from './DashboardLayout';
import { tourApi } from '../api/dashboardApi';
import { useLocalImage } from '../hooks/useLocalImage';
import ExportDialog from './ExportDialog';

const TourThumbnail = ({ tourId, url, alt }) => {
  const getLocalUrl = useLocalImage(tourId, url);
  return <img src={() => getLocalUrl() || url} alt={alt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
};

const Dashboard = () => {
  const state = createState({
    tours: [],
    loading: true,
    error: '',
    exportTourData: null,
    showCreateModal: false,
    newTourTitle: '',
  });

  const loadTours = async () => {
    try {
      state.loading = true;
      state.tours = await tourApi.getDashboard();
    } catch {
      state.error = 'Failed to load tours';
    } finally {
      state.loading = false;
    }
  };

  onMount(() => {
    void loadTours();
  });

  const handleCreateTour = async (e) => {
    e.preventDefault();
    if (!state.newTourTitle.trim()) return;
    try {
      const newTour = await tourApi.createTour({ title: state.newTourTitle, description: '' });
      state.showCreateModal = false;
      state.newTourTitle = '';
      navigate(`/editor/${newTour.id}`);
    } catch (err) {
      console.error(err);
      state.error = err.message || 'Failed to create tour';
    }
  };

  const handleDuplicateTour = async (id, e) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await tourApi.duplicateTour(id);
      await loadTours();
    } catch {
      state.error = 'Failed to duplicate tour';
    }
  };

  const handleDeleteTour = async (id, e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!confirm('Are you sure you want to delete this tour?')) return;
    try {
      await tourApi.deleteTour(id);
      await loadTours();
    } catch {
      state.error = 'Failed to delete tour';
    }
  };

  return (
    <DashboardLayout>
      {() => {
        if (state.loading) {
          return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              Loading tours…
            </div>
          );
        }

        return (
          <>
            <div className="page-header">
              <h1 className="page-title">My Tours</h1>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      const tour = await tourApi.openExisting();
                      navigate(`/editor/${tour.id}`);
                    } catch (err) {
                      state.error = err.message || 'Failed to open tour folder';
                    }
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Open Existing
                </button>
                <button onClick={() => { state.showCreateModal = true; }} className="btn btn-primary btn-sm">
                  + New Tour
                </button>
              </div>
            </div>

            {() => state.error && <div className="error-bar">{() => state.error}</div>}

            {state.tours.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🌐</div>
                <h3 className="empty-state-title">No tours yet</h3>
                <p className="empty-state-text">Create your first virtual tour to get started.</p>
                <button onClick={() => { state.showCreateModal = true; }} className="btn btn-primary">Create Tour</button>
              </div>
            ) : (
              <div className="tour-grid">
                {state.tours.map((tour) => (
                  <div className="tour-card">
                    <Link to={`/editor/${tour.id}`} style={{ display: 'block' }}>
                      <div className="tour-thumb">
                        {tour.scenes?.[0]?.thumbnail ? (
                          <TourThumbnail tourId={tour.id} url={tour.scenes[0].thumbnail} alt={tour.title} />
                        ) : (
                          <span style={{ fontSize: '1.5rem' }}>🌐</span>
                        )}
                        <div className="tour-actions" onClick={(e) => e.stopPropagation()}>
                          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); state.exportTourData = tour; }} className="btn-icon" title="Export">📦</button>
                          <button onClick={(e) => void handleDuplicateTour(tour.id, e)} className="btn-icon" title="Duplicate">📋</button>
                          <button onClick={(e) => void handleDeleteTour(tour.id, e)} className="btn-icon" title="Delete" style={{ color: 'var(--color-danger)' }}>🗑️</button>
                        </div>
                      </div>
                      <div className="tour-info">
                        <div className="tour-title">{tour.title}</div>
                        <div className="tour-meta">
                          <span className={`badge ${tour.status === 'published' ? 'badge-published' : 'badge-draft'}`}>
                            {tour.status || 'draft'}
                          </span>
                          <span>{`${tour.scenes_count || tour.scenes?.length || 0} scenes · ${new Date(tour.updated_at).toLocaleDateString()}`}</span>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}

            <ExportDialog
              isOpen={() => !!state.exportTourData}
              onClose={() => { state.exportTourData = null; }}
              tourId={() => state.exportTourData?.id}
              tourTitle={() => state.exportTourData?.title}
            />

            {() => state.showCreateModal && (
              <div className="modal-overlay">
                <div className="modal-box modal-sm">
                  <div className="modal-head">
                    <span className="modal-head-title">Create New Tour</span>
                    <button className="modal-close-btn" onClick={() => { state.showCreateModal = false; }}>×</button>
                  </div>
                  <div className="modal-body">
                    <form onSubmit={handleCreateTour}>
                      <label className="label">Tour Name</label>
                      <input
                        type="text"
                        value={() => state.newTourTitle}
                        onInput={(e) => { state.newTourTitle = e.currentTarget.value; }}
                        className="input-field"
                        placeholder="Enter tour name"
                        autoFocus
                      />
                      <div className="flex gap-2" style={{ marginTop: '16px' }}>
                        <button type="button" onClick={() => { state.showCreateModal = false; }} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
                        <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create</button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </>
        );
      }}
    </DashboardLayout>
  );
};

export default Dashboard;
