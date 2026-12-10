import CalibrationForm from '@/Components/Calibrations/CalibrationForm';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';

export default function Edit({
    calibration,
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
            <Head title={`Edit Kalibrasi: ${calibration.tag_number}`} />

            <div className="max-w-6xl mx-auto space-y-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <span className="badge badge-warning font-mono text-xs mb-1">
                            Mode Edit Admin
                        </span>
                        <h1 className="text-xl font-extrabold text-slate-900">
                            Edit Kalibrasi: {calibration.tag_number} ({calibration.document_number || '-'})
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Perbarui hasil pengukuran kalibrasi, personel pengesahan, atau catatan kelayakan alat.
                        </p>
                    </div>
                    <Link
                        href={route('calibrations.show', calibration.id)}
                        className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold shrink-0"
                    >
                        ← Kembali ke Detail
                    </Link>
                </div>

                <CalibrationForm
                    calibration={calibration}
                    user={auth.user}
                    isEdit={true}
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
