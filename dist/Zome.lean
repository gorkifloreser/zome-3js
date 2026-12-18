import Std
/- Zome de Caduaño. Identidades algebraicas. Las magnitudes enteras pueden
   representar cualquier escala fija común. No se afirma resistencia física. -/
namespace Zome

-- b es el número de anillos intermedios. Niveles = b+1.
def diagonales (n b : Nat) := n + 2*n*b
def rombos (n b : Nat) := diagonales n b + n
def triangulado (n b : Nat) := rombos n b + n*b

theorem cuenta_rombos (n b : Nat) : rombos n b = 2*n*(b+1) := by
  unfold rombos diagonales
  simp only [Nat.mul_add, Nat.mul_one]
  omega

theorem cuenta_triangulos (n b : Nat) : triangulado n b = n*(3*b+2) := by
  unfold triangulado rombos diagonales
  simp only [Nat.mul_add, Nat.mul_comm n 3, Nat.mul_assoc, Nat.mul_left_comm n 3, Nat.mul_left_comm n 2]
  omega

-- Conteo de extremos con nudos de 5 y 6 vías. b+1 anillos intermedios.
theorem extremos (n b : Nat) :
    n + 5*n + 6*n*b + 4*n = 2 * triangulado n (b+1) := by
  rw [cuenta_triangulos]
  simp only [Nat.mul_add, Nat.mul_one, Nat.mul_assoc, Nat.mul_left_comm n 3, Nat.mul_left_comm n 2]
  omega

theorem caso16 : rombos 16 7 = 256 ∧ triangulado 16 7 = 368 ∧
    3*(1+16*7) - diagonales 16 7 = 99 := by decide

def dist2 (x y z u v w : Int) := (x-u)^2 + (y-v)^2 + (z-w)^2

theorem distancia (x y z u v w : Int) :
    dist2 x y z u v w = (x^2+y^2+z^2)+(u^2+v^2+w^2)-2*(x*u+y*v+z*w) := by
  unfold dist2
  rw [show (2:Int) = 1 + 1 by decide]
  simp only [Int.pow_succ, Int.pow_zero, Int.one_mul, Int.mul_one, Int.sub_eq_add_neg, Int.add_mul, Int.mul_add, Int.neg_mul, Int.mul_neg, Int.neg_neg, Int.mul_assoc, Int.mul_comm, Int.mul_left_comm]
  omega

theorem giro (x y z c s r : Int) (h : c^2 + s^2 = r^2) :
    (c*x-s*y)^2 + (s*x+c*y)^2 + (r*z)^2 = r^2*(x^2+y^2+z^2) := by
  have h1 := congrArg (fun a => a * x^2) h
  have h2 := congrArg (fun a => a * y^2) h
  simp only [Int.pow_succ, Int.pow_zero, Int.one_mul, Int.mul_one, Int.sub_eq_add_neg, Int.add_mul, Int.mul_add, Int.neg_mul, Int.mul_neg, Int.neg_neg, Int.mul_assoc, Int.mul_comm, Int.mul_left_comm] at h1 h2 ⊢
  omega

-- El óculo quita la estrella polar. Cada franja aporta 2n diagonales y n lados.
theorem con_oculo (n f : Nat) :
    n + f * (2*n + n) = n * (3*f + 1) := by
  simp only [Nat.mul_add, Nat.mul_one, Nat.mul_assoc, Nat.mul_left_comm f 2, Nat.mul_left_comm n 3, Nat.mul_comm f n]
  omega

theorem gota16 : triangulado 16 9 = 464 ∧ 16 * (3*9 + 1) = 448 := by decide

-- Cierre algebraico condicionado al modelo reducido de un aro:
-- Si a*u(i+1) = -b*u(i), entonces a^k*u(k) = (-b)^k*u(0).
theorem propaga (u : Nat → Int) (a b : Int)
    (h : ∀ j, a * u (j+1) = (-b) * u j) (k : Nat) :
    a^k * u k = (-b)^k * u 0 := by
  induction k with
  | zero => simp
  | succ j ih =>
    rw [Int.pow_succ, Int.pow_succ, Int.mul_assoc, h j]
    rw [Int.mul_left_comm, ih]
    simp only [Int.mul_assoc, Int.mul_comm, Int.mul_left_comm]

theorem cierre (u : Nat → Int) (a b : Int) (k : Nat)
    (h : ∀ j, a * u (j+1) = (-b) * u j) (periodo : u k = u 0)
    (asim : a^k ≠ (-b)^k) : u 0 = 0 := by
  have r := propaga u a b h k
  rw [periodo] at r
  apply Classical.byContradiction
  intro h0
  exact asim (Int.eq_of_mul_eq_mul_right h0 r)
end Zome
