import Checkbox from '@/Components/Checkbox';
import InputError from '@/Components/InputError';
import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';

export default function Login({ status, canResetPassword }) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();

        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <div
            className="relative min-h-screen flex items-center justify-center bg-slate-950 bg-cover bg-center bg-no-repeat p-4 sm:p-6"
            style={{ backgroundImage: "url('/images/petrokimia-bg.webp')" }}
        >
            <Head title="Log in" />

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-slate-950/75 via-emerald-950/60 to-slate-900/75 backdrop-blur-[1px]" />

            {/* Centered Login Card */}
            <div className="relative z-10 w-full max-w-md mx-auto">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/40 overflow-hidden">
                    {/* Top Petrokimia Accent Strip (Green + Gold) */}
                    <div className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-amber-400" />

                    <div className="p-6 sm:p-8">
                        {/* Header with Logo */}
                        <div className="flex items-center gap-3.5 mb-6">
                            <img
                                src="/images/logo.png"
                                alt="Logo"
                                className="w-12 h-12 object-contain rounded-xl shrink-0"
                            />
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                                    Petrokimia Gresik
                                </span>
                                <h2 className="text-xl font-extrabold text-slate-900 leading-tight">
                                    Masuk ke Sistem Instrument 2
                                </h2>
                            </div>
                        </div>

                        {status && (
                            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                                {status}
                            </div>
                        )}

                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="email"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Email
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    name="email"
                                    value={data.email}
                                    autoComplete="username"
                                    autoFocus
                                    required
                                    placeholder="nama@petrokimia-gresik.com"
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition"
                                />
                                <InputError message={errors.email} className="mt-1.5" />
                            </div>

                            <div>
                                <label
                                    htmlFor="password"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Password
                                </label>
                                <div className="relative">
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={data.password}
                                        autoComplete="current-password"
                                        required
                                        placeholder="Masukkan password"
                                        onChange={(e) => setData('password', e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 pr-16 text-sm text-slate-800 placeholder-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-emerald-700 transition"
                                        tabIndex={-1}
                                    >
                                        {showPassword ? 'Sembunyi' : 'Lihat'}
                                    </button>
                                </div>
                                <InputError message={errors.password} className="mt-1.5" />
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <label className="flex items-center cursor-pointer">
                                    <Checkbox
                                        name="remember"
                                        checked={data.remember}
                                        onChange={(e) => setData('remember', e.target.checked)}
                                        className="text-emerald-600 focus:ring-emerald-500 rounded"
                                    />
                                    <span className="ms-2 text-xs text-slate-600">
                                        Ingat saya
                                    </span>
                                </label>

                                {canResetPassword && (
                                    <Link
                                        href={route('password.request')}
                                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                                    >
                                        Lupa password?
                                    </Link>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full mt-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60 transition flex items-center justify-center gap-2"
                            >
                                {processing ? (
                                    <>
                                        <span className="loading loading-spinner loading-xs" />
                                        <span>Memproses...</span>
                                    </>
                                ) : (
                                    <span>Masuk</span>
                                )}
                            </button>
                        </form>

                        <div className="mt-6 pt-4 border-t border-slate-200/80 text-center">
                            <p className="text-[11px] text-slate-400 font-medium">
                                Petrokimia Gresik • Instrument &amp; Electrical
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
