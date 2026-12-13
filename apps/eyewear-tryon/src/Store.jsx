/* eslint-disable */
import { observable } from "mobx";


const store = observable({
    camera: undefined,
    cameras: [],
    canvasElement: undefined,
    mirror: true,
    modelIndex: 0,
    showOccluderWireframe: false,
    showDummyGlasses: false,
    recording: undefined,

    fetchCameras() {
        if (navigator.mediaDevices) {
            navigator.mediaDevices.getUserMedia({ video: true }).then(_res => {
                navigator.mediaDevices.enumerateDevices()
                    .then((devices) => {
                        const newCameras = [];
                        devices.forEach((device) => {
                            if (device.kind === "videoinput") {
                                newCameras.push(device);
                            }
                        });
                        this.cameras = newCameras;
                    })
                    .catch((err) => {
                        console.error("Error retrieving devices: ", err);
                    });
            }).catch(err => {
                console.warn("Camera access denied or unavailable", err);
            });
        } else {
            console.warn("navigator.mediaDevices is undefined. Secure context (HTTPS) is required for camera access.");
        }
    }
});

export const keyFrames = [];

export default store;



