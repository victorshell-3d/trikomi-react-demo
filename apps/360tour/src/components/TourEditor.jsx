import { createState, watch } from '@trikomi/core/ui';
import { navigate } from '../router';
import DashboardLayout from './DashboardLayout';
import { tourApi, sceneApi, uploadApi, shapeApi, hotspotApi, audioPointApi } from '../api/dashboardApi';
import SceneSidebar from './editor/SceneSidebar';
import EditorSidebar from './editor/EditorSidebar';
import ImageViewer from './editor/ImageViewer';
import AddSceneModal from './editor/AddSceneModal';
import ScenePropertiesModal from './editor/ScenePropertiesModal';
import AddHotspotModal from './editor/AddHotspotModal';
import ImageSelectDialog from './ImageSelectDialog';
import ExportDialog from './ExportDialog';
import FloorPlanModal from './FloorPlanModal';
import TourSettingsModal from './editor/TourSettingsModal';

const TourEditor = ({ tourId }) => {
  const state = createState({
    tour: null,
    scenes: [],
    activeScene: null,
    loading: true,
    error: '',
    showAddScene: false,
    uploading: false,
    showProperties: false,
    fileInputKey: 0,
    leftSidebarOpen: true,
    rightSidebarOpen: false,
    rightSidebarTab: 'hotspots',
    hotspotCreationMode: false,
    pendingHotspotCoords: null,
    showAddHotspot: false,
    shapeCreationMode: false,
    showExportDialog: false,
    currentShape: null,
    selectedShape: null,
    audioPointCreationMode: false,
    selectedAudioPoint: null,
    initialViewCreationMode: false,
    showImageDialog: false,
    galleryTarget: null,
    showFloorPlanModal: false,
    showTourSettings: false,
    tourSettings: null,
  });

  const loadTour = async () => {
    try {
      state.loading = true;
      const tourData = await tourApi.getTour(tourId);
      state.tour = tourData;
      state.tourSettings = tourData.settings || {};

      const scenesWithData = await Promise.all(
        (tourData.scenes || []).map(async (scene) => {
          try {
            const hotspots = await hotspotApi.getHotspots(tourId, scene.id);
            const audio_points = await audioPointApi.getAudioPoints(tourId, scene.id);
            return { ...scene, hotspots, audio_points };
          } catch {
            return { ...scene, hotspots: [], audio_points: [] };
          }
        })
      );

      state.scenes = scenesWithData;
      if (scenesWithData.length > 0 && !state.activeScene) {
        state.activeScene = scenesWithData[0];
      }
    } catch {
      state.error = 'Failed to load tour';
    } finally {
      state.loading = false;
    }
  };

  watch(() => tourId, () => { void loadTour(); }, { immediate: true });

  const handleSceneSelect = async (scene) => {
    state.activeScene = scene;
    if (scene.id && (!scene.hotspots || scene.hotspots.length === 0)) {
      try {
        const hotspots = await hotspotApi.getHotspots(tourId, scene.id);
        const updated = { ...scene, hotspots };
        state.activeScene = updated;
        state.scenes = state.scenes.map((s) => (s.id === scene.id ? updated : s));
      } catch {
        // silent
      }
    }
  };

  const handleAddScene = async (sceneName) => {
    try {
      const newScene = await sceneApi.createScene(tourId, { name: sceneName, panorama: '' });
      state.scenes = [...state.scenes, newScene];
      state.activeScene = newScene;
    } catch (err) {
      console.error(err);
      state.error = err.message || 'Failed to create scene';
    }
  };

  const handleDeleteScene = async (sceneId) => {
    if (!confirm('Delete this scene?')) return;
    try {
      await sceneApi.deleteScene(tourId, sceneId);
      const updated = state.scenes.filter((s) => s.id !== sceneId);
      state.scenes = updated;
      if (state.activeScene?.id === sceneId) state.activeScene = updated[0] || null;
    } catch {
      state.error = 'Failed to delete scene';
    }
  };

  const handleUpdateSettings = async (newSettings) => {
    try {
      const updatedTour = await tourApi.updateSettings(tourId, newSettings);
      state.tour = updatedTour;
      state.tourSettings = updatedTour.settings || {};
    } catch {
      state.error = 'Failed to update tour settings';
    }
  };

  const handleUploadPanorama = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file || !state.activeScene) return;
    try {
      state.uploading = true;
      const result = await uploadApi.uploadPanorama(tourId, file, state.activeScene.id);
      const updated = { ...state.activeScene, panorama: result.url, thumbnail: result.thumbnail_url };
      state.activeScene = updated;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
    } catch (err) {
      console.error('Upload error:', err);
      state.error = 'Failed to upload panorama: ' + (err.message || 'unknown error');
    } finally {
      state.uploading = false;
      state.fileInputKey += 1;
    }
  };

  const startHotspotCreation = () => {
    state.hotspotCreationMode = true;
    state.rightSidebarTab = 'hotspots';
    if (!state.rightSidebarOpen) state.rightSidebarOpen = true;
  };

  const handleImageClickForHotspot = (yaw, pitch) => {
    state.pendingHotspotCoords = { yaw, pitch };
    state.showAddHotspot = true;
    state.hotspotCreationMode = false;
  };

  const handleImageClickForInitialView = async (yaw, pitch) => {
    if (!state.activeScene) return;
    try {
      const updated = await sceneApi.updateScene(tourId, state.activeScene.id, { initial_view: { yaw, pitch } });
      state.activeScene = updated;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
    } catch {
      state.error = 'Failed to set initial view';
    }
    state.initialViewCreationMode = false;
  };

  const handleCreateHotspot = async (hotspotData) => {
    if (!state.activeScene) return;
    try {
      const newHotspot = await hotspotApi.createHotspot(tourId, state.activeScene.id, hotspotData);
      if (newHotspot.type === 'scene' || newHotspot.target_scene_id) {
        const targetId = newHotspot.target_scene_id || newHotspot.targetScene?.id;
        const targetScene = state.scenes.find((s) => s.id === targetId);
        if (targetScene && !newHotspot.thumbnail) {
          newHotspot.thumbnail = targetScene.thumbnail || targetScene.thumbnail_url;
        }
      }
      const updated = { ...state.activeScene, hotspots: [...(state.activeScene.hotspots || []), newHotspot] };
      state.activeScene = updated;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
    } catch {
      state.error = 'Failed to create hotspot';
    }
    state.pendingHotspotCoords = null;
  };

  const handleDeleteHotspot = async (hotspotId) => {
    try {
      await hotspotApi.deleteHotspot(tourId, state.activeScene.id, hotspotId);
      const updated = state.activeScene.hotspots.filter((h) => h.id !== hotspotId);
      state.activeScene = { ...state.activeScene, hotspots: updated };
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? { ...s, hotspots: updated } : s));
    } catch {
      state.error = 'Failed to delete hotspot';
    }
  };

  const handleUpdateHotspot = async (hotspotId, data) => {
    try {
      const updatedHotspot = await hotspotApi.updateHotspot(tourId, state.activeScene.id, hotspotId, data);
      const updatedHotspots = state.activeScene.hotspots.map((h) => (h.id === hotspotId ? updatedHotspot : h));
      state.activeScene = { ...state.activeScene, hotspots: updatedHotspots };
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? { ...s, hotspots: updatedHotspots } : s));
      return updatedHotspot;
    } catch (err) {
      state.error = 'Failed to update hotspot';
      throw err;
    }
  };

  const startAudioPointCreation = () => {
    state.audioPointCreationMode = true;
    state.rightSidebarTab = 'audio';
    if (!state.rightSidebarOpen) state.rightSidebarOpen = true;
  };

  const handleImageClickForAudio = async (yaw, pitch) => {
    if (!state.activeScene || !state.audioPointCreationMode) return;
    try {
      const newAudioPoint = {
        title: `Audio ${(state.activeScene.audio_points || []).length + 1}`,
        yaw,
        pitch,
        audio_url: '',
      };
      const created = await audioPointApi.createAudioPoint(tourId, state.activeScene.id, newAudioPoint);
      const updated = { ...state.activeScene, audio_points: [...(state.activeScene.audio_points || []), created] };
      state.activeScene = updated;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
      state.selectedAudioPoint = created;
    } catch {
      state.error = 'Failed to create audio point';
    }
    state.audioPointCreationMode = false;
  };

  const handleDeleteAudioPoint = async (pointId) => {
    try {
      await audioPointApi.deleteAudioPoint(tourId, state.activeScene.id, pointId);
      const updated = (state.activeScene.audio_points || []).filter((p) => p.id !== pointId);
      state.activeScene = { ...state.activeScene, audio_points: updated };
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? { ...s, audio_points: updated } : s));
      if (state.selectedAudioPoint?.id === pointId) state.selectedAudioPoint = null;
    } catch {
      state.error = 'Failed to delete audio point';
    }
  };

  const handleUpdateAudioPoint = async (pointId, data) => {
    try {
      const updated = await audioPointApi.updateAudioPoint(tourId, state.activeScene.id, pointId, data);
      const updatedPoints = state.activeScene.audio_points.map((p) => (p.id === pointId ? updated : p));
      state.activeScene = { ...state.activeScene, audio_points: updatedPoints };
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? { ...s, audio_points: updatedPoints } : s));
      return updated;
    } catch (err) {
      state.error = 'Failed to update audio point';
      throw err;
    }
  };

  const handleDeleteShape = async (shapeId) => {
    try {
      await shapeApi.deleteShape(tourId, state.activeScene.id, shapeId);
      const updated = (state.activeScene.shapes || []).filter((s) => s.id !== shapeId);
      state.activeScene = { ...state.activeScene, shapes: updated };
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? { ...s, shapes: updated } : s));
      if (state.selectedShape?.id === shapeId) state.selectedShape = null;
    } catch {
      state.error = 'Failed to delete shape';
    }
  };

  const handleUpdateShape = async (shapeId, updates) => {
    try {
      if (updates.media && updates.media.id) {
        const currentShape = (state.activeScene.shapes || []).find((s) => s.id === shapeId);
        if (currentShape?.media_files?.length) {
          for (const media of currentShape.media_files) {
            await shapeApi.detachMedia(tourId, state.activeScene.id, shapeId, media.id);
          }
        }
        await shapeApi.attachMedia(tourId, state.activeScene.id, shapeId, updates.media.id, {
          title: updates.media.title || updates.media.original_name,
          description: updates.media.description,
        });
        const { media: _media, ...otherUpdates } = updates;
        if (Object.keys(otherUpdates).length > 0) {
          await shapeApi.updateShape(tourId, state.activeScene.id, shapeId, otherUpdates);
        }
      } else {
        await shapeApi.updateShape(tourId, state.activeScene.id, shapeId, updates);
      }

      const updatedShapes = (state.activeScene.shapes || []).map((s) => (s.id === shapeId ? { ...s, ...updates } : s));
      const updatedScene = { ...state.activeScene, shapes: updatedShapes };
      state.activeScene = updatedScene;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updatedScene : s));
      if (state.selectedShape?.id === shapeId) {
        state.selectedShape = { ...state.selectedShape, ...updates };
      }
    } catch (err) {
      console.error('Failed to update shape:', err);
      state.error = 'Failed to update shape';
    }
  };

  const handleImageSelect = async (image) => {
    if (state.galleryTarget === 'audio' && state.selectedAudioPoint) {
      const audioUrl = image.url || image.file_path || `images/${image.id}`;
      await handleUpdateAudioPoint(state.selectedAudioPoint.id, { audio_url: audioUrl });
      state.selectedAudioPoint = { ...state.selectedAudioPoint, audio_url: audioUrl };
    } else if (state.galleryTarget === 'shape' && state.selectedShape) {
      await handleUpdateShape(state.selectedShape.id, { media: image, action_type: 'show_image' });
      state.selectedShape = {
        ...state.selectedShape,
        media: image,
        media_files: [{ id: image.id, file_path: image.url || image.file_path, url: image.url, original_name: image.original_name }],
      };
    } else if (state.galleryTarget === 'panorama' && state.activeScene) {
      const updated = { ...state.activeScene, panorama: image.url, thumbnail: image.thumbnail_url || image.url };
      state.activeScene = updated;
      state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
      await sceneApi.updateScene(tourId, state.activeScene.id, { panorama: image.url, thumbnail: image.thumbnail_url || image.url });
    }
    state.showImageDialog = false;
  };

  const handleShapePointClick = async (x, y) => {
    if (!state.shapeCreationMode || !state.currentShape) return;
    const updatedShape = { ...state.currentShape, points: [...state.currentShape.points, { x, y }] };
    state.currentShape = updatedShape;

    if (updatedShape.points.length >= 3) {
      const firstPoint = updatedShape.points[0];
      const distance = Math.sqrt(Math.pow(x - firstPoint.x, 2) + Math.pow(y - firstPoint.y, 2));
      if (distance < 20) {
        const newShape = {
          id: Date.now().toString(),
          name: `Shape ${(state.activeScene.shapes || []).length + 1}`,
          type: 'polygon',
          points: updatedShape.points,
          style: { strokeColor: '#ff0000', fillColor: 'rgba(255, 255, 255, 0.3)', lineWidth: 3 },
        };
        try {
          await shapeApi.createShape(tourId, state.activeScene.id, newShape);
        } catch (err) {
          console.error('Failed to save shape to API:', err);
        }
        const updated = { ...state.activeScene, shapes: [...(state.activeScene.shapes || []), newShape] };
        state.activeScene = updated;
        state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
        state.shapeCreationMode = false;
        state.currentShape = null;
      }
    }
  };

  return (
    <DashboardLayout>
      {() => {
        if (state.loading) {
          return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
              <div style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Loading…</div>
            </div>
          );
        }

        return (
          <>
            <div className="editor-layout">
              {() => state.leftSidebarOpen && (
                <SceneSidebar
                  tourId={tourId}
                  scenes={state.scenes}
                  activeScene={state.activeScene}
                  onSceneSelect={(s) => void handleSceneSelect(s)}
                  onAddScene={() => { state.showAddScene = true; }}
                  onDeleteScene={(id) => void handleDeleteScene(id)}
                  onManageFloorPlan={() => { state.showFloorPlanModal = true; }}
                />
              )}

              <ImageViewer
                tourId={tourId}
                activeScene={state.activeScene}
                uploading={state.uploading}
                onUpload={(e) => void handleUploadPanorama(e)}
                error={state.error}
                leftSidebarOpen={state.leftSidebarOpen}
                rightSidebarOpen={state.rightSidebarOpen}
                onToggleLeftSidebar={() => { state.leftSidebarOpen = !state.leftSidebarOpen; }}
                onToggleRightSidebar={() => { state.rightSidebarOpen = !state.rightSidebarOpen; }}
                onBack={() => navigate('/dashboard')}
                onShowProperties={() => { state.showProperties = true; }}
                onPreview={() => navigate(`/tour/${tourId}`)}
                onExport={() => { state.showExportDialog = true; }}
                hotspotCreationMode={state.hotspotCreationMode}
                shapeCreationMode={state.shapeCreationMode}
                audioPointCreationMode={state.audioPointCreationMode}
                initialViewCreationMode={state.initialViewCreationMode}
                currentShape={state.currentShape}
                onImageClick={(yaw, pitch) => {
                  if (state.hotspotCreationMode) handleImageClickForHotspot(yaw, pitch);
                  if (state.audioPointCreationMode) void handleImageClickForAudio(yaw, pitch);
                  if (state.initialViewCreationMode) void handleImageClickForInitialView(yaw, pitch);
                }}
                onShapeClick={(x, y) => void handleShapePointClick(x, y)}
                onCancelHotspotCreation={() => { state.hotspotCreationMode = false; }}
                onCancelShapeCreation={() => { state.shapeCreationMode = false; state.currentShape = null; }}
                onCancelAudioPointCreation={() => { state.audioPointCreationMode = false; }}
                onCancelInitialViewCreation={() => { state.initialViewCreationMode = false; }}
                fileInputKey={state.fileInputKey}
                onOpenImageDialog={() => {
                  state.galleryTarget = 'panorama';
                  state.showImageDialog = true;
                }}
              />

              {() => state.rightSidebarOpen && (
                <EditorSidebar
                  activeScene={state.activeScene}
                  scenes={state.scenes}
                  activeTab={state.rightSidebarTab}
                  onTabChange={(t) => { state.rightSidebarTab = t; }}
                  onStartHotspotCreation={startHotspotCreation}
                  onDeleteHotspot={(id) => void handleDeleteHotspot(id)}
                  onUpdateHotspot={handleUpdateHotspot}
                  hotspotCreationMode={state.hotspotCreationMode}
                  onStartShapeCreation={() => { state.shapeCreationMode = true; state.currentShape = { points: [] }; }}
                  onDeleteShape={(id) => void handleDeleteShape(id)}
                  shapeCreationMode={state.shapeCreationMode}
                  onStartAudioPointCreation={startAudioPointCreation}
                  onDeleteAudioPoint={(id) => void handleDeleteAudioPoint(id)}
                  onUpdateAudioPoint={handleUpdateAudioPoint}
                  audioPointCreationMode={state.audioPointCreationMode}
                  tourId={tourId}
                  tourSettings={state.tourSettings}
                  onUpdateSettings={handleUpdateSettings}
                  onOpenSettings={() => { state.showTourSettings = true; }}
                  onUpdateScene={async (updates) => {
                    const updated = await sceneApi.updateScene(tourId, state.activeScene.id, updates);
                    state.activeScene = updated;
                    state.scenes = state.scenes.map((s) => (s.id === state.activeScene.id ? updated : s));
                  }}
                  selectedShape={state.selectedShape}
                  onSelectShape={(s) => { state.selectedShape = s; }}
                  onUpdateShape={handleUpdateShape}
                  selectedAudioPoint={state.selectedAudioPoint}
                  onSelectAudioPoint={(p) => { state.selectedAudioPoint = p; }}
                  onOpenImageDialog={() => {
                    if (state.selectedAudioPoint) state.galleryTarget = 'audio';
                    else if (state.selectedShape) state.galleryTarget = 'shape';
                    state.showImageDialog = true;
                  }}
                />
              )}
            </div>

            <AddSceneModal
              isOpen={() => state.showAddScene}
              onClose={() => { state.showAddScene = false; }}
              onAdd={(name) => void handleAddScene(name)}
            />

            <ScenePropertiesModal
              isOpen={() => state.showProperties}
              onClose={() => { state.showProperties = false; }}
              activeScene={state.activeScene}
              tourId={tourId}
              setActiveScene={(s) => { state.activeScene = s; }}
              uploading={state.uploading}
              onOpenPanoramaDialog={() => {
                state.galleryTarget = 'panorama';
                state.showImageDialog = true;
              }}
              onSetInitialView={() => {
                state.showProperties = false;
                state.initialViewCreationMode = true;
              }}
            />

            <AddHotspotModal
              isOpen={() => state.showAddHotspot}
              onClose={() => {
                state.showAddHotspot = false;
                state.pendingHotspotCoords = null;
              }}
              onAdd={(data) => void handleCreateHotspot(data)}
              scenes={() => state.scenes}
              currentSceneId={() => state.activeScene?.id}
              yaw={() => state.pendingHotspotCoords?.yaw || 0}
              pitch={() => state.pendingHotspotCoords?.pitch || 0}
              tourId={tourId}
            />

            <ImageSelectDialog
              isOpen={() => state.showImageDialog}
              onClose={() => { state.showImageDialog = false; }}
              tourId={tourId}
              onImageSelect={(img) => void handleImageSelect(img)}
            />

            <ExportDialog
              isOpen={() => state.showExportDialog}
              onClose={() => { state.showExportDialog = false; }}
              tourId={tourId}
              tourTitle={state.tour?.title || '360 Tour'}
            />

            <FloorPlanModal
              isOpen={() => state.showFloorPlanModal}
              onClose={() => { state.showFloorPlanModal = false; }}
              tourId={tourId}
              tourSettings={() => state.tourSettings || {}}
              onUpdateSettings={handleUpdateSettings}
              scenes={() => state.scenes}
              onUpdateScene={async (sceneId, updates) => {
                const updated = await sceneApi.updateScene(tourId, sceneId, updates);
                state.scenes = state.scenes.map((s) => (s.id === sceneId ? updated : s));
                if (state.activeScene?.id === sceneId) state.activeScene = updated;
              }}
            />

            <TourSettingsModal
              isOpen={() => state.showTourSettings}
              tourId={tourId}
              tourData={() => state.tour}
              onClose={() => { state.showTourSettings = false; }}
              onUpdateSettings={handleUpdateSettings}
            />
          </>
        );
      }}
    </DashboardLayout>
  );
};

export default TourEditor;
