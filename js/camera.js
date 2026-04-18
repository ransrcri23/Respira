/* ========================================
   Respira — Camera Module
   MediaPipe Face Mesh integration
   ======================================== */

const RespiraCamera = (() => {
  let faceMesh = null;
  let camera = null;
  let latestLandmarks = null;
  let isRunning = false;
  let onResultsCallback = null;

  async function init() {
    const videoEl = document.getElementById('camera-video');

    faceMesh = new FaceMesh({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
      }
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    faceMesh.onResults((results) => {
      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        latestLandmarks = results.multiFaceLandmarks[0];
        Detection.processLandmarks(latestLandmarks);
        if (onResultsCallback) onResultsCallback(latestLandmarks);
      }
    });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 }
      });
      videoEl.srcObject = stream;
      await videoEl.play();

      camera = new window.Camera(videoEl, {
        onFrame: async () => {
          if (isRunning) {
            await faceMesh.send({ image: videoEl });
          }
        },
        width: 640,
        height: 480
      });

      return true;
    } catch (err) {
      console.warn('Camera not available:', err);
      return false;
    }
  }

  function start(callback) {
    onResultsCallback = callback || null;
    isRunning = true;
    if (camera) {
      camera.start();
    }
  }

  function stop() {
    isRunning = false;
    if (camera) {
      camera.stop();
    }
    onResultsCallback = null;
  }

  function getLatestLandmarks() {
    return latestLandmarks;
  }

  return {
    init,
    start,
    stop,
    getLatestLandmarks
  };
})();
