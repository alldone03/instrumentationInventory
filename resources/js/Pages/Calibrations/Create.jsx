import CalibrationForm from '@/Components/Calibrations/CalibrationForm';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';

export default function Create({
    calibratorOptions = [],
    supervisorOptions = [],
    referenceStandardOptions = [],
    locationOptions = [],
    manufacturerOptions = [],
    modelOptions = [],
}) {
    const { auth } = usePage().props;

    return (
        <AuthenticatedLayout>
            <Head title="Tambah Kalibrasi Sensor" />

            <div className="max-w-6xl mx-auto space-y-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <span className="badge badge-primary font-mono text-xs mb-1">
                            Form Lembar Data Kalibrasi
                        </span>
                        <h1 className="text-xl font-extrabold text-slate-900">
                            Tambah Data Kalibrasi Sensor
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Lengkapi identitas UUT, peralatan standar, hasil pengujian As Found / As Left, dan tanda tangan digital.
                        </p>
                    </div>
                    <Link
                        href={route('calibrations.index')}
                        className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold shrink-0"
                    >
                        ← Kembali ke Daftar Kalibrasi
                    </Link>
                </div>

                <CalibrationForm
                    user={auth.user}
                    enableDraft={true}
                    calibratorOptions={calibratorOptions}
                    supervisorOptions={supervisorOptions}
                    referenceStandardOptions={referenceStandardOptions}
                    locationOptions={locationOptions}
                    manufacturerOptions={manufacturerOptions}
                    modelOptions={modelOptions}
                />
            </div>
        </AuthenticatedLayout>
    );
}
