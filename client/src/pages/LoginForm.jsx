// components/auth/LoginForm.tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useForm, useWatch } from "react-hook-form";
import * as z from "zod";
import { useState } from "react";
import { Loader2, AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";

// Password validation schema
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const formSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(passwordRegex, "Must contain uppercase, lowercase, and numbers"),
});

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const { tokenSetter } = useAuth();
  const { loading, error, fetchData } = useApi("/auth/login", "POST");
  const navigate = useNavigate();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });
  const passwordValue = useWatch({
    control: form.control,
    name: "password",
  });

  async function onSubmit(values) {
    const responseData = await fetchData(values);

    if (responseData && responseData.status === 200) {
      tokenSetter(responseData?.data?.token);
      setTimeout(() => {
        navigate("/");
      }, 2000);
    }
  }

  return (
    <div className="auth-screen min-h-[500px] flex items-center justify-center p-4">
      <ThemeToggle className="fixed right-4 top-4 z-50 sm:right-6 sm:top-6" />
      <Card className="auth-panel w-full max-w-md">
        <div className="relative z-10">
          <div className="auth-heading">
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              Welcome Back
            </h1>
            <p className="text-muted-foreground mt-2">
              Sign in to access your account
            </p>
          </div>

          <div className="auth-form-content">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                {error && (
                  <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg border border-destructive/20 animate-in fade-in slide-in-from-top-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span className="text-sm font-medium">{error}</span>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-medium text-neutral-700">
                        Email Address
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            placeholder="your@email.com"
                            {...field}
                            className="border-neutral-300 focus:border-black focus:ring-2 focus:ring-black/10 transition-all duration-200 py-5 text-base"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400">
                            @
                          </span>
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs font-medium mt-1" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex justify-between items-center">
                        <FormLabel className="font-medium text-neutral-700">
                          Password
                        </FormLabel>
                        {passwordValue && (
                          <div className="flex items-center gap-1 text-xs">
                            {passwordRegex.test(passwordValue) ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                <span className="text-green-600 font-medium">
                                  Strong password
                                </span>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                                <span className="text-red-500 font-medium">
                                  Needs improvement
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            {...field}
                            className="border-neutral-300 focus:border-black focus:ring-2 focus:ring-black/10 transition-all duration-200 py-5 text-base pr-10" // Added pr-10 to prevent text from overlapping icon
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700 focus:outline-none"
                          >
                            {showPassword ? (
                              <EyeOff className="h-5 w-5" />
                            ) : (
                              <Eye className="h-5 w-5" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        <PasswordRequirement
                          met={passwordValue?.length >= 8}
                          text="8+ characters"
                        />
                        <PasswordRequirement
                          met={/[A-Z]/.test(passwordValue || "")}
                          text="Uppercase letter"
                        />
                        <PasswordRequirement
                          met={/[a-z]/.test(passwordValue || "")}
                          text="Lowercase letter"
                        />
                        <PasswordRequirement
                          met={/\d/.test(passwordValue || "")}
                          text="Number"
                        />
                      </div>
                      <FormMessage className="text-xs font-medium mt-1" />
                    </FormItem>
                  )}
                />

                {/* UPDATED: Changed button color to solid black/slate */}
                <Button
                  type="submit"
                  disabled={loading}
                  className="auth-submit w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-6 text-base transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign in to your account"
                  )}
                </Button>
              </form>
            </Form>

            <div className="auth-footer mt-8 pt-6 border-t border-neutral-200 text-center">
              <p className="text-sm text-neutral-600">
                Don't have an account?{" "}
                <Link
                  to="/signup"
                  className="font-medium text-slate-900 hover:underline transition-colors"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

// Helper component for password requirements
const PasswordRequirement = ({ met, text }) => (
  <div className="flex items-center gap-1.5">
    <div
      className={`w-1.5 h-1.5 rounded-full ${
        met ? "bg-green-500" : "bg-neutral-400"
      }`}
    />
    <span
      className={`text-xs ${met ? "text-neutral-700" : "text-neutral-500"}`}
    >
      {text}
    </span>
  </div>
);
