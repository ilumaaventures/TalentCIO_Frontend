import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '@/lib/apiClient';

export const useAttendanceClock = ({
    currentUser,
    selectedUserId,
    calendarDate,
    isPresentOnlyMode,
    attendanceStartActionText,
    isDossierComplete,
    applyImmediateAttendanceUpdate,
    fetchTodayStatus,
    fetchMonthHistory
}) => {
    const [currentTime, setCurrentTime] = useState(new Date());
    const [loadingLocation, setLoadingLocation] = useState(false);
    const [showDossierModal, setShowDossierModal] = useState(false);
    const [showCheckoutConfirmModal, setShowCheckoutConfirmModal] = useState(false);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const handleClockIn = async () => {
        if (!isDossierComplete) {
            setShowDossierModal(true);
            return;
        }

        if (!navigator.geolocation) {
            toast.error(`Geolocation is not supported by your browser. Please use a modern browser to ${attendanceStartActionText}.`);
            return;
        }

        const executeClockIn = async (locationData) => {
            setLoadingLocation(true);
            try {
                const payload = { location: locationData };
                const { data: attendanceRecord } = await api.post('/attendance/clock-in', payload);
                applyImmediateAttendanceUpdate(attendanceRecord);
                toast.success(isPresentOnlyMode ? 'Present Marked Successfully' : 'Clocked In Successfully');
                fetchTodayStatus();
                if (!selectedUserId || selectedUserId === currentUser?._id) {
                    fetchMonthHistory(calendarDate.getFullYear(), calendarDate.getMonth() + 1, { skipCache: true });
                }
            } catch (error) {
                toast.error(error.response?.data?.message || (isPresentOnlyMode ? 'Error Marking Present' : 'Error Clocking In'));
            } finally {
                setLoadingLocation(false);
            }
        };

        setLoadingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                executeClockIn({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                }).catch(err => {
                    console.error("Unhandled error during clock in:", err);
                    toast.error("An unexpected error occurred during clock in.");
                    setLoadingLocation(false);
                });
            },
            (err) => {
                setLoadingLocation(false);
                if (err.code === 1) {
                    toast.error(`Location permission is denied. Please allow location access in your browser to ${attendanceStartActionText}.`);
                } else if (err.code === 2) {
                    toast.error(`Location unavailable. Please turn on your system/device location service to ${attendanceStartActionText}.`);
                } else if (err.code === 3) {
                    toast.error(`Location request timed out. Please ensure GPS/location is enabled and try again.`);
                } else {
                    toast.error(`Please enable location to proceed with ${attendanceStartActionText}.`);
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    };

    const handleClockOut = () => {
        if (!isDossierComplete) {
            setShowDossierModal(true);
            return;
        }
        setShowCheckoutConfirmModal(true);
    };

    const confirmClockOut = async () => {
        setShowCheckoutConfirmModal(false);

        const executeClockOut = async (locationData) => {
            setLoadingLocation(true);
            try {
                const payload = { location: locationData };
                const { data: attendanceRecord } = await api.post('/attendance/clock-out', payload);
                applyImmediateAttendanceUpdate(attendanceRecord);
                toast.success('Clocked Out Successfully');
                fetchTodayStatus();
                if (!selectedUserId || selectedUserId === currentUser?._id) {
                    fetchMonthHistory(calendarDate.getFullYear(), calendarDate.getMonth() + 1, { skipCache: true });
                }
            } catch (error) {
                toast.error(error.response?.data?.message || 'Error Clocking Out');
            } finally {
                setLoadingLocation(false);
            }
        };

        if (!navigator.geolocation) {
            toast.error('Geolocation is not supported by your browser.');
            return;
        }

        setLoadingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                executeClockOut({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                }).catch(err => {
                    console.error("Unhandled error during clock out:", err);
                    toast.error("An unexpected error occurred during clock out.");
                    setLoadingLocation(false);
                });
            },
            (err) => {
                setLoadingLocation(false);
                if (err.code === 1) {
                    toast.error('Location permission is denied. Please allow location access in your browser to check out.');
                } else if (err.code === 2) {
                    toast.error('Location unavailable. Please turn on your system/device location service to check out.');
                } else if (err.code === 3) {
                    toast.error('Location request timed out. Please ensure GPS/location is enabled and try again.');
                } else {
                    toast.error('Please enable location to proceed with check out.');
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    };

    return {
        currentTime,
        loadingLocation,
        showDossierModal,
        setShowDossierModal,
        showCheckoutConfirmModal,
        setShowCheckoutConfirmModal,
        handleClockIn,
        handleClockOut,
        confirmClockOut
    };
};

export default useAttendanceClock;
